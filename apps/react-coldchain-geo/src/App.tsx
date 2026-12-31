import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMaskedValue,
  useDecisionGuard,
  useGeoView,
  useHostContext,
  useLaunchParams,
  useLoambaseLastError,
  useOntologyAction,
  useOntologyAggregate,
  useOntologyFacets,
  useOntologyMetric,
  useOntologyQueryBatch,
  useSimulation,
  useUrlState,
} from '@loambase/osdk-react';
import { SdkGovernanceBar } from './components/SdkGovernanceBar';
import { OfflineChinaGeo3D, type GeoCameraMode } from './components/OfflineChinaGeo3D';
import { ExpiryHourglassPanel } from './components/ExpiryHourglassPanel';
import { RouteReorgConsole } from './components/RouteReorgConsole';
import { DirectorController } from './components/DirectorController';
import {
  PLAN_PRESETS,
  computeColdChainSimulation,
  fmtNum,
  fmtWan,
  type PlanPresetId,
  type RerouteLevers,
  type ScCarrierRow,
  type ScColdBatchRow,
  type ScColdChainAlertRow,
  type ScGovernanceTicketRow,
  type ScHospitalDemandRow,
  type ScTransferOrderRow,
  type ScTransportRouteRow,
  type ScWarehouseRow,
  type WarRoomAct,
} from './types';

declare global {
  interface Window {
    __SC_DIRECTOR__?: {
      goToAct: (act: WarRoomAct) => void;
      setCameraMode: (mode: GeoCameraMode) => void;
      setFocusedHub: (whId: string) => void;
      setShowIsochrone: (show: boolean) => void;
      setSelectedBatch: (batchNo: string) => void;
      setLevers: (partial: Partial<RerouteLevers>) => void;
      applyPlan: (preset: Exclude<PlanPresetId, 'custom'>) => void;
      setPlaying: (playing: boolean) => void;
      setClean: (clean: boolean) => void;
      runServerSim: () => void;
      triggerStagePlan: () => void;
      triggerExportOrder: () => void;
    };
  }
}

interface CausalSimResp {
  deltas?: Array<{ var?: string; before?: number; after?: number; change?: number }>;
}

export function App() {
  const { context, transportMode } = useHostContext();
  const { getParam, setUrlState } = useUrlState();
  const { launchParams, caseId, shadowMode } = useLaunchParams<{
    act?: number | string;
    director?: string;
    clean?: string | boolean;
  }>();
  const { error: globalError, clearError } = useLoambaseLastError();

  // Phase 1: Single batched query across all 8 cold-chain ontology objects
  const batchQueries = useMemo(
    () => ({
      warehouses: { objectName: 'ScWarehouse', options: { pageSize: 20 } },
      batches: { objectName: 'ScColdBatch', options: { pageSize: 50 } },
      carriers: { objectName: 'ScCarrier', options: { pageSize: 20 } },
      routes: { objectName: 'ScTransportRoute', options: { pageSize: 50 } },
      hospitals: { objectName: 'ScHospitalDemand', options: { pageSize: 50 } },
      alerts: { objectName: 'ScColdChainAlert', options: { pageSize: 30 } },
      transfers: { objectName: 'ScTransferOrder', options: { pageSize: 50 } },
      tickets: { objectName: 'ScGovernanceTicket', options: { pageSize: 30 } },
    }),
    [],
  );
  const batch = useOntologyQueryBatch(batchQueries);

  const warehousesQ = { records: batch.recordsOf<ScWarehouseRow>('warehouses'), maskedProperties: batch.maskedOf('warehouses') };
  const batchesQ = { records: batch.recordsOf<ScColdBatchRow>('batches') };
  const carriersQ = { records: batch.recordsOf<ScCarrierRow>('carriers') };
  const routesQ = { records: batch.recordsOf<ScTransportRouteRow>('routes') };
  const hospitalsQ = { records: batch.recordsOf<ScHospitalDemandRow>('hospitals') };
  const alertsQ = { records: batch.recordsOf<ScColdChainAlertRow>('alerts') };
  const transfersQ = { records: batch.recordsOf<ScTransferOrderRow>('transfers') };
  const ticketsQ = { records: batch.recordsOf<ScGovernanceTicketRow>('tickets') };

  // Live Ontology Metrics
  const shortageMetric = useOntologyMetric('ScHospitalDemand', 'sc_shortage_qty_total', {
    where: { period_date: '20261130' },
  });
  const nearExpiryMetric = useOntologyMetric('ScColdBatch', 'sc_near_expiry_value', {
    where: { period_date: '20261120' },
  });

  // Director & interactive choreography state
  const initialAct = (() => {
    const raw = Number(launchParams.act ?? getParam('act') ?? 1);
    return (raw >= 1 && raw <= 4 ? raw : 1) as WarRoomAct;
  })();

  const [act, setAct] = useState<WarRoomAct>(initialAct);
  const [cameraMode, setCameraMode] = useState<GeoCameraMode>('national');
  const [focusedHubId, setFocusedHubId] = useState<string>('WH-SH-01');
  const [showIsochrone, setShowIsochrone] = useState<boolean>(true);
  const [selectedBatchNo, setSelectedBatchNo] = useState<string>('LOT-SH-0921');
  const [levers, setLevers] = useState<RerouteLevers>(PLAN_PRESETS[0]!.levers);
  const [activePreset, setActivePreset] = useState<PlanPresetId>('plan_a');
  const [playing, setPlaying] = useState<boolean>(
    () => (launchParams.director ?? getParam('director')) === 'auto',
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () =>
      String(launchParams.clean ?? getParam('clean') ?? '') === '1' ||
      getParam('clean') === 'true',
  );

  // Phase 2/3: Single Multi-Layer Geo View (warehouses + hospitals + alerts) + Bucket Aggregate + Facets
  const cameraBbox = useMemo(() => {
    if (cameraMode === 'east_zoom') return { minLng: 115, minLat: 27, maxLng: 124, maxLat: 35 };
    if (cameraMode === 'reroute') return { minLng: 111, minLat: 27, maxLng: 124, maxLat: 35 };
    return { minLng: 73, minLat: 18, maxLng: 135, maxLat: 54 };
  }, [cameraMode]);
  const geoLayers = useGeoView({
    bbox: cameraBbox,
    layers: [
      {
        layerId: 'warehouses',
        objectName: 'ScWarehouse',
        latField: 'lat',
        lngField: 'lng',
        tooltipField: 'wh_name',
        limit: 100,
      },
      {
        layerId: 'hospitals',
        objectName: 'ScHospitalDemand',
        latField: 'lat',
        lngField: 'lng',
        tooltipField: 'hospital_name',
        limit: 200,
      },
      {
        layerId: 'alerts',
        objectName: 'ScColdChainAlert',
        latField: 'lat',
        lngField: 'lng',
        tooltipField: 'summary',
        limit: 100,
      },
    ],
  });
  const expiryBuckets = useOntologyAggregate('ScColdBatch', {
    where: { period_date: '20261120' },
    groupBy: [
      {
        propertyApiName: 'expiry_days_left',
        alias: 'expiry_bucket',
        buckets: [
          { label: '<=30d', max: 30 },
          { label: '31-90d', min: 30, max: 90 },
          { label: '>90d', min: 90 },
        ],
      },
    ],
    metrics: [
      {
        propertyApiName: 'near_expiry_value_cny',
        op: 'SUM',
        alias: 'bucket_val',
        windowType: 'SHARE_OF_TOTAL',
        windowAlias: 'val_share',
      },
    ],
  });
  const hospFacets = useOntologyFacets('ScHospitalDemand', {
    facets: [
      { propertyApiName: 'region', excludeSelfFilter: true },
      { propertyApiName: 'priority_level' },
    ],
  });
  const [caption, setCaption] = useState<string>(
    'ACT 01 · 全国 6 大医药冷库 3D 态势 · 点击上海/武汉冷库查看等时圈与断链医院',
  );
  const [stagedStageId, setStagedStageId] = useState<string | null>(null);
  const [stagedMessage, setStagedMessage] = useState<string>('');
  const [exportMessage, setExportMessage] = useState<string>('');
  const directorTimersRef = useRef<number[]>([]);
  const leversRef = useRef<RerouteLevers>(levers);
  leversRef.current = levers;

  // Live OMG FEEL Decision Models
  const gspGuard = useDecisionGuard('sc_gsp_compliance_guard', {
    objectId: selectedBatchNo,
    parameters: { as_of: '2026-11-30' },
  });
  const shortageGuard = useDecisionGuard('sc_shortage_expiry_scorecard', {
    objectId: 'HOSP-SH-01@2026-11',
    parameters: { as_of: '2026-11-30' },
  });

  // Live Causal Simulation hook
  const causalSim = useSimulation<CausalSimResp>({
    mode: 'causal',
    scenario: 'sc_coldchain_closed_loop',
    target: 'ScHospitalDemand.sc_shortage_qty_total',
  });

  // Live Action & L1 Export hook
  const action = useOntologyAction({
    invalidateObjects: ['ScColdBatch', 'ScTransferOrder', 'ScGovernanceTicket', 'ScHospitalDemand'],
  });

  const clearDirectorTimers = useCallback(() => {
    for (const id of directorTimersRef.current) window.clearTimeout(id);
    directorTimersRef.current = [];
  }, []);

  const crisisHospitals = useMemo(
    () => hospitalsQ.records.filter((h) => h.period_date === '20261130'),
    [hospitalsQ.records],
  );
  const p0Hospitals = useMemo(
    () => crisisHospitals.filter((h) => h.priority_level === 'P0'),
    [crisisHospitals],
  );
  const crisisBatches = useMemo(
    () => batchesQ.records.filter((b) => b.period_date === '20261120'),
    [batchesQ.records],
  );

  const outcome = useMemo(
    () => computeColdChainSimulation(levers, crisisHospitals),
    [levers, crisisHospitals],
  );

  const totalShortageQty = useMemo(() => {
    if (typeof shortageMetric.value === 'number' && shortageMetric.value > 0) {
      return shortageMetric.value;
    }
    return crisisHospitals.reduce((acc, h) => acc + (Number(h.shortage_qty) || 0), 0);
  }, [shortageMetric.value, crisisHospitals]);

  const totalNearExpiryCny = useMemo(() => {
    if (typeof nearExpiryMetric.value === 'number' && nearExpiryMetric.value > 0) {
      return nearExpiryMetric.value;
    }
    return crisisBatches.reduce((acc, b) => acc + (Number(b.near_expiry_value_cny) || 0), 0);
  }, [nearExpiryMetric.value, crisisBatches]);

  const shWarehouse = warehousesQ.records.find((w) => w.wh_id === 'WH-SH-01');
  const shTempDisplay = formatMaskedValue(
    shWarehouse as unknown as Record<string, unknown>,
    'current_temp_c',
    warehousesQ.maskedProperties,
    { formatter: (v) => `${v}°C` },
  );

  const serverSimDelta = useMemo(() => {
    const list = causalSim.data?.deltas;
    if (!Array.isArray(list)) return null;
    const hit = list.find((d) => d.var === 'ScHospitalDemand.sc_shortage_qty_total');
    if (!hit || typeof hit.before !== 'number' || typeof hit.after !== 'number') return null;
    return {
      before: hit.before,
      after: hit.after,
      change: typeof hit.change === 'number' ? hit.change : hit.after - hit.before,
    };
  }, [causalSim.data]);

  const handleRunServerSim = useCallback(
    (override?: RerouteLevers) => {
      const lv = override ?? leversRef.current;
      void causalSim.run({
        mode: 'causal',
        scenario: 'sc_coldchain_closed_loop',
        target: 'ScHospitalDemand.sc_shortage_qty_total',
        interventions: [
          {
            var: 'ScTransferOrder.sc_transfer_qty_total',
            mode: 'PERCENT',
            amount: Math.round(lv.wuhanFefoPct * 2.4 + lv.nanjingDetourPct * 1.4),
          },
          {
            var: 'ScTransportRoute.sc_disrupted_route_delay_hrs',
            mode: 'PERCENT',
            amount: -Math.round(lv.nanjingDetourPct * 0.65),
          },
        ],
        options: {
          baseline: {
            kind: 'COMPARISON',
            window: { from: '2026-10-31T16:00:00.000Z', to: '2026-11-30T16:00:00.000Z' },
          },
          clampNonNegative: true,
          horizonPeriods: 4,
          periodDays: 1,
        },
      });
    },
    [causalSim],
  );

  const handleSelectPreset = useCallback((presetId: Exclude<PlanPresetId, 'custom'>) => {
    const found = PLAN_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    leversRef.current = { ...found.levers };
    setLevers({ ...found.levers });
    if (presetId === 'plan_b') {
      setFocusedHubId('WH-WH-02');
      setCameraMode('reroute');
    } else if (presetId === 'plan_a') {
      setFocusedHubId('WH-SH-01');
      setCameraMode('east_zoom');
    }
  }, []);

  const handleStagePlan = useCallback(async () => {
    setStagedMessage('');
    const suffix = String(Date.now()).slice(-5);
    try {
      const res = await action.stagePlan({
        planName: `华东台风冷链应急组合令（零断供 · 消化近效期 ¥${outcome.wuhanExpiryDigestedWan}万）`,
        scenario: 'action_plan',
        caseId: caseId || undefined,
        shadowOnly: shadowMode || undefined,
        purpose: '锁定 9.4°C 超温批次 LOT-SH-0921 并下发武汉 FEFO + 南京副仓绕行冷链调拨令',
        riskLevel: 'HIGH',
        actions: [
          {
            objectName: 'ScColdBatch',
            actionName: 'sc_lock_cold_batch',
            primaryKeyValue: 'LOT-SH-0921',
            purpose: 'GSP 温控超标(9.4°C > 8°C)强制质量锁批隔离',
            riskLevel: 'HIGH',
            input: {
              gsp_status: 'QUARANTINED_LOCKED',
              lock_reason: '上海冷库 2 号冷机故障致峰值 9.4°C 突破 2-8°C GSP 红线，QP 隔离禁止跨仓发运',
            },
          },
          {
            objectName: 'ScTransferOrder',
            actionName: 'sc_dispatch_transfer_plan',
            primaryKeyValue: `TRF-WH-FEFO-${suffix}`,
            purpose: '武汉仓近效期优先调拨(FEFO)支援上海/杭州 P0 三甲医院',
            riskLevel: 'MEDIUM',
            input: {
              transfer_id: `TRF-WH-FEFO-${suffix}`,
              from_wh_id: 'WH-WH-02',
              region: 'EAST',
              to_hospital: '复旦大学附属中山医院/浙大一院集群',
              to_city: '上海',
              batch_no: 'LOT-WH-0812',
              qty: 2800,
              carrier_id: 'CAR-SF-MED-02',
              est_cost_cny: 210000,
              expiry_saved_cny: 2600000,
              qp_approval_status: 'PENDING_QP',
              status: 'PROPOSED',
              period_date: '20261120',
            },
          },
          {
            objectName: 'ScTransferOrder',
            actionName: 'sc_dispatch_transfer_plan',
            primaryKeyValue: `TRF-NJ-DET-${suffix}`,
            purpose: '南京副仓干线绕行补给苏州/无锡/宁波核心三甲医院',
            riskLevel: 'MEDIUM',
            input: {
              transfer_id: `TRF-NJ-DET-${suffix}`,
              from_wh_id: 'WH-NJ-03',
              region: 'EAST',
              to_hospital: '苏州大学附属第一医院/宁大一院集群',
              to_city: '苏州',
              batch_no: 'LOT-NJ-1102',
              qty: 2000,
              carrier_id: 'CAR-SINO-03',
              est_cost_cny: 130000,
              expiry_saved_cny: 0,
              qp_approval_status: 'PENDING_QP',
              status: 'PROPOSED',
              period_date: '20261120',
            },
          },
        ],
      });
      if (res.cancelled) {
        setStagedMessage('已取消提交（可调整方案杠杆后再次预演）。');
      } else {
        setStagedStageId(res.stageId || `stage-${suffix}`);
        setStagedMessage(
          `✓ 已成功预演并暂存 3 条冷链应急指令（stageId=${res.stageId || 'OK'}），已推送质量受权人(QP)与 /inbox 审批流。`,
        );
      }
    } catch (err) {
      setStagedMessage(`预演提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, caseId, outcome.wuhanExpiryDigestedWan, shadowMode]);

  const handleExportChangeOrder = useCallback(async () => {
    setExportMessage('');
    try {
      const res = await action.exportChangeOrder({
        stageId: stagedStageId || undefined,
        format: 'xlsx',
        columnMapping: {
          transfer_id: 'WMS_TRANSFER_NO',
          from_wh_id: 'SOURCE_COLD_HUB',
          to_hospital: 'TARGET_HOSPITAL',
          batch_no: 'PHARMA_LOT_NO',
          qty: 'DISPATCH_QTY',
          carrier_id: 'GSP_CARRIER_CODE',
        },
      });
      setExportMessage(`✓ 已导出 L1 变更指令单：${res.filename}（WMS/TMS 标准格式）`);
    } catch (err) {
      setExportMessage(`导出提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, stagedStageId]);

  // Auto-Director Choreography Loop
  useEffect(() => {
    clearDirectorTimers();
    if (!playing) return;
    const cues: Array<{ delay: number; fn: () => void }> = [
      {
        delay: 0,
        fn: () => {
          setAct(1);
          setCameraMode('national');
          setFocusedHubId('WH-SH-01');
          setShowIsochrone(true);
          setLevers({ wuhanFefoPct: 0, nanjingDetourPct: 0, coldTrucks: 0, useUncertifiedCarrier: false });
          setCaption('ACT 01 · 全国 6 大医药冷库 3D 实时态势 · 上海冷机故障 + 武汉 ¥420万近效期');
        },
      },
      {
        delay: 5500,
        fn: () => {
          setCameraMode('east_zoom');
          setFocusedHubId('WH-SH-01');
          setShowIsochrone(true);
          setCaption('ACT 01 · 展开上海 2.5D 12h/24h/48h 等时圈 · 锁定长三角 18 家告急三甲医院');
        },
      },
      {
        delay: 11500,
        fn: () => {
          setAct(2);
          setSelectedBatchNo('LOT-SH-0921');
          setCaption('ACT 02 · GSP 卫士硬拦截 LOT-SH-0921（9.4°C > 8°C）· 严禁超温流出');
        },
      },
      {
        delay: 16500,
        fn: () => {
          setSelectedBatchNo('LOT-WH-0812');
          setCaption('ACT 02 · 2.5D 效期沙漏锁定武汉 ¥420万 2–8°C 合规近效期批次（剩 18 天）');
        },
      },
      {
        delay: 22000,
        fn: () => {
          setAct(3);
          handleSelectPreset('plan_a');
          setCaption('ACT 03 · 对比 Plan A（硬等上海解封）：4 家核心医院断供，损失 ¥248 万');
        },
      },
      {
        delay: 27500,
        fn: () => {
          handleSelectPreset('plan_b');
          handleRunServerSim();
          setCaption('ACT 03 · 切换 Plan B（武汉 FEFO + 南京绕行）：绿色 3D 弧线直达 · 零断供 · 消化 ¥260万');
        },
      },
      {
        delay: 34500,
        fn: () => {
          setAct(4);
          setCaption('ACT 04 · stageActionPlan 一键打包锁批与调拨令 + 导出 L1 WMS/TMS 变单');
        },
      },
      {
        delay: 42000,
        fn: () => {
          setPlaying(false);
          setCaption('演播完成 · 可自由交互或按 1-4 切换幕次');
        },
      },
    ];
    directorTimersRef.current = cues.map((c) => window.setTimeout(c.fn, c.delay));
    return clearDirectorTimers;
  }, [playing, clearDirectorTimers, handleRunServerSim, handleSelectPreset]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        setPlaying(false);
        const nextAct = Number(e.key) as WarRoomAct;
        setAct(nextAct);
        if (nextAct === 3) {
          setCameraMode('reroute');
        }
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'h') {
        setDockHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Programmatic DirectorController hook for Playwright & GlobalCopilot
  useEffect(() => {
    window.__SC_DIRECTOR__ = {
      goToAct: (next) => {
        setPlaying(false);
        setAct(next);
        if (next === 1) {
          setCameraMode('national');
          setFocusedHubId('WH-SH-01');
        } else if (next === 3) {
          setCameraMode('reroute');
        }
      },
      setCameraMode: (m) => setCameraMode(m),
      setFocusedHub: (whId) => setFocusedHubId(whId),
      setShowIsochrone: (s) => setShowIsochrone(s),
      setSelectedBatch: (batchNo) => setSelectedBatchNo(batchNo),
      setLevers: (partial) => {
        setActivePreset('custom');
        setLevers((prev) => ({ ...prev, ...partial }));
      },
      applyPlan: (preset) => handleSelectPreset(preset),
      setPlaying: (p) => setPlaying(p),
      setClean: (c) => setDockHidden(c),
      runServerSim: () => handleRunServerSim(),
      triggerStagePlan: () => {
        void handleStagePlan();
      },
      triggerExportOrder: () => {
        void handleExportChangeOrder();
      },
    };
    return () => {
      delete window.__SC_DIRECTOR__;
    };
  }, [handleExportChangeOrder, handleRunServerSim, handleSelectPreset, handleStagePlan]);

  const gspBreachCount = crisisBatches.filter((b) => b.gsp_breach_flag > 0 || b.max_temp_c > 8).length;
  const gspCertifiedCount = carriersQ.records.filter((c) => c.gsp_certified === 'YES').length;
  const geoLayerCounts = useMemo(() => {
    const out = { warehouses: 0, hospitals: 0, alerts: 0 };
    const meta = (geoLayers.data as { metadata?: { layers?: Array<{ layerId?: string; count?: number }> } } | null)?.metadata;
    if (Array.isArray(meta?.layers)) {
      for (const l of meta.layers) {
        if (l.layerId === 'warehouses') out.warehouses = Number(l.count ?? 0);
        else if (l.layerId === 'hospitals') out.hospitals = Number(l.count ?? 0);
        else if (l.layerId === 'alerts') out.alerts = Number(l.count ?? 0);
      }
    }
    return out;
  }, [geoLayers.data]);

  return (
    <div className={`warroom-shell ${dockHidden ? 'clean-mode' : ''}`}>
      {/* Top Tactical Header */}
      <header className="warroom-topbar">
        <div className="brand-group">
          <div className="brand-logo">SC</div>
          <div>
            <div className="brand-title">
              医药冷链全国 3D 仓网应急沙盘
              <span className="brand-tag">华康生物 · GSP 2–8°C</span>
            </div>
            <div className="brand-sub">
              {transportMode === 'bridge' || transportMode === 'http'
                ? `实时本体连接 · ${context?.workspaceId || 'ws_sc_coldchain'} · 离线 3D 地理引擎`
                : '本地离线预览模式 · 离线 3D 地理引擎'}
              {shadowMode ? ' · 🛡 Shadow 影子推演' : ''}
            </div>
          </div>
        </div>

        <div className="topbar-kpi-strip">
          <div className="tb-kpi">
            <span>上海冷库实时温度</span>
            <strong className="val-crimson">{shTempDisplay} · 2号机故障</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>华东 T+36h 缺口</span>
            <strong className="val-crimson">
              {fmtNum(act >= 3 && activePreset === 'plan_b' ? outcome.remainingShortageQty : totalShortageQty)} 支 ·{' '}
              {act >= 3 ? outcome.stockoutHospitals : crisisHospitals.length} 院
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>武汉近效期高危库</span>
            <strong className="val-amber">¥{fmtWan(totalNearExpiryCny)} 万</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>GSP 超温拦截</span>
            <strong className="val-crimson">{gspBreachCount} 批 (LOT-SH-0921)</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>OMG FEEL 护栏</span>
            <strong className={act >= 3 && outcome.guardrails.allPassed ? 'badge-emerald' : 'badge-critical'}>
              {act >= 3 && outcome.guardrails.allPassed ? 'GSP + 保供全绿' : shortageGuard.verdict?.grade || 'CRITICAL'}
            </strong>
          </div>
        </div>
      </header>

      {globalError && (
        <div className="error-banner" role="alert">
          <span>
            连接提示：{globalError.message}
            {globalError.traceId ? `（traceId=${globalError.traceId}）` : ''}
          </span>
          <button onClick={clearError}>关闭</button>
        </div>
      )}

      {/* Main 4-Act Stage */}
      <main className="warroom-stage">
        {act === 1 && (
          <div className="act1-layout">
            <OfflineChinaGeo3D
              warehouses={warehousesQ.records}
              routes={routesQ.records}
              hospitals={hospitalsQ.records}
              cameraMode={cameraMode}
              focusedHubId={focusedHubId}
              showIsochrone={showIsochrone}
              rerouteStrength={0}
              wuhanFefoPct={0}
              nanjingDetourPct={0}
              onSelectHub={(id) => {
                setFocusedHubId(id);
                if (id === 'WH-SH-01' || id === 'WH-NJ-03') setCameraMode('east_zoom');
                if (id === 'WH-WH-02') setCameraMode('reroute');
              }}
              onCameraChange={setCameraMode}
              onToggleIsochrone={() => setShowIsochrone((s) => !s)}
              onNextAct={() => {
                setPlaying(false);
                setAct(2);
              }}
            />

            <aside className="intel-rail">
              <div className="glass-card intel-alert-card">
                <div className="section-mini-title">实时台风与冷链红灯态势</div>
                <div className="alert-item is-crimson">
                  <strong>超强台风“海燕”封锁长三角干线</strong>
                  <span>沪杭 / 沪宁 / 杭甬干线封闭，预计延误 34~48h</span>
                </div>
                <div className="alert-item is-crimson">
                  <strong>上海中心冷库 2 号冷机失灵 ({shTempDisplay})</strong>
                  <span>在途批次 LOT-SH-0921 突破 8°C 红线，已被 DMN 强制拦截</span>
                </div>
                <div className="alert-item is-amber">
                  <strong>武汉华中冷库 ¥{fmtWan(totalNearExpiryCny)} 万近效期预警</strong>
                  <span>LOT-WH-0812/0815 全程 2–8°C 合规，距 90 天红线仅剩 16~18 天</span>
                </div>
              </div>

              <div className="glass-card intel-hospitals-card">
                <div className="intel-hosp-head">
                  <div>
                    <div className="section-mini-title">受波及三甲医院（{crisisHospitals.length} 家）</div>
                    <strong>6 家 P0 级极危 · 12 家 T+36h 告急</strong>
                  </div>
                  <span className="pill-cyan">{gspCertifiedCount} 家 GSP 承运商就绪</span>
                </div>
                <div className="mini-hosp-list">
                  {p0Hospitals.slice(0, 6).map((h) => (
                    <div key={h.demand_key} className="mini-hosp-row">
                      <div>
                        <strong>{h.hospital_name}</strong>
                        <span>
                          {h.city} · 缺口 {fmtNum(h.shortage_qty)} 支
                        </span>
                      </div>
                      <span className="pill-crimson">剩 {h.stock_hours_left}h</span>
                    </div>
                  ))}
                </div>
                <button
                  className="btn-primary full-width"
                  onClick={() => {
                    setPlaying(false);
                    setAct(2);
                  }}
                >
                  启动 GSP 排查与 2.5D 效期沙漏 →
                </button>
              </div>
            </aside>
          </div>
        )}

        {act === 2 && (
          <ExpiryHourglassPanel
            batches={batchesQ.records}
            alerts={alertsQ.records}
            hospitals={hospitalsQ.records}
            selectedBatchNo={selectedBatchNo}
            onSelectBatch={setSelectedBatchNo}
            gspVerdict={gspGuard.verdict}
            shortageVerdict={shortageGuard.verdict}
            onNextAct={() => {
              setPlaying(false);
              setAct(3);
              handleSelectPreset('plan_b');
              handleRunServerSim();
            }}
          />
        )}

        {act === 3 && (
          <div className="act3-layout">
            <OfflineChinaGeo3D
              warehouses={warehousesQ.records}
              routes={routesQ.records}
              hospitals={hospitalsQ.records}
              cameraMode={cameraMode === 'national' ? 'reroute' : cameraMode}
              focusedHubId={activePreset === 'plan_a' ? 'WH-SH-01' : 'WH-WH-02'}
              showIsochrone={showIsochrone}
              rerouteStrength={outcome.rerouteStrength}
              wuhanFefoPct={levers.wuhanFefoPct}
              nanjingDetourPct={levers.nanjingDetourPct}
              outcome={outcome}
              compact
              onCameraChange={setCameraMode}
              onToggleIsochrone={() => setShowIsochrone((s) => !s)}
            />

            <RouteReorgConsole
              mode="simulate"
              levers={levers}
              activePreset={activePreset}
              outcome={outcome}
              serverSimDelta={serverSimDelta}
              serverSimLoading={causalSim.loading}
              onSelectPreset={handleSelectPreset}
              onChangeLevers={(next) => {
                setActivePreset('custom');
                setLevers(next);
              }}
              onRunServerSim={handleRunServerSim}
              onNextAct={() => {
                setPlaying(false);
                setAct(4);
              }}
              transfers={transfersQ.records}
              tickets={ticketsQ.records}
              submitting={action.submitting}
              stagedStageId={stagedStageId}
              stagedMessage={stagedMessage}
              exportMessage={exportMessage}
              onStagePlan={() => void handleStagePlan()}
              onExportChangeOrder={() => void handleExportChangeOrder()}
              onBackToStart={() => setAct(1)}
            />
          </div>
        )}

        {act === 4 && (
          <RouteReorgConsole
            mode="execute"
            levers={levers}
            activePreset={activePreset}
            outcome={outcome}
            serverSimDelta={serverSimDelta}
            serverSimLoading={causalSim.loading}
            onSelectPreset={handleSelectPreset}
            onChangeLevers={(next) => {
              setActivePreset('custom');
              setLevers(next);
            }}
            onRunServerSim={handleRunServerSim}
            onNextAct={() => setAct(4)}
            transfers={transfersQ.records}
            tickets={ticketsQ.records}
            submitting={action.submitting}
            stagedStageId={stagedStageId}
            stagedMessage={stagedMessage}
            exportMessage={exportMessage}
            onStagePlan={() => void handleStagePlan()}
            onExportChangeOrder={() => void handleExportChangeOrder()}
            onBackToStart={() => {
              setPlaying(false);
              setCameraMode('national');
              setFocusedHubId('WH-SH-01');
              setAct(1);
            }}
          />
        )}
      </main>

      <DirectorController
        act={act}
        playing={playing}
        caption={caption}
        hidden={dockHidden}
        onSelectAct={(next) => {
          setPlaying(false);
          setAct(next);
          void setUrlState({ act: String(next) }, { replace: true });
          if (next === 3) setCameraMode('reroute');
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleHide={() => setDockHidden(true)}
      />

      <SdkGovernanceBar
        theme="dark"
        primaryObject="ScHospitalDemand"
        reasoningTarget="ScHospitalDemand.sc_shortage_qty_total"
        reasoningScenario="sc_coldchain_closed_loop"
        enableWorkflow
        primaryAction={{
          objectName: 'ScTransferOrder',
          actionName: 'sc_dispatch_transfer_plan',
          sampleInput: {
            transfer_id: 'DRY-SC-CHECK',
            from_wh_id: focusedHubId,
            batch_no: selectedBatchNo,
          },
        }}
        selection={{
          objectName: 'ScWarehouse',
          primaryKey: focusedHubId,
          batchNo: selectedBatchNo,
        }}
        dataAsOf={batch.dataAsOf}
        simulationBadge="前端敏感度计算 · 底表全部来自 SDK + 后端 DMN/因果引擎校验"
        extraBadge={`Geo 多图层 仓${geoLayerCounts.warehouses}/院${geoLayerCounts.hospitals}/警${geoLayerCounts.alerts} · 效期分桶${expiryBuckets.records.length} · 区域分面${hospFacets.bucketsOf('region').length}`}
        presetValue={{ act, cameraMode, focusedHubId, selectedBatchNo, levers }}
        onLoadPreset={(v) => {
          if (typeof v.act === 'number' && v.act >= 1 && v.act <= 4) setAct(v.act as WarRoomAct);
          if (typeof v.focusedHubId === 'string') setFocusedHubId(v.focusedHubId);
          if (typeof v.selectedBatchNo === 'string') setSelectedBatchNo(v.selectedBatchNo);
          if (v.levers && typeof v.levers === 'object') setLevers(v.levers as RerouteLevers);
        }}
      />
    </div>
  );
}
