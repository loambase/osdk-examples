import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMaskedValue,
  useDecisionGuard,
  useHostContext,
  useLaunchParams,
  useLoambaseLastError,
  useObjectSchema,
  useOntologyAction,
  useOntologyAggregate,
  useOntologyFacets,
  useOntologyMetric,
  useOntologyQueryBatch,
  useUrlState,
} from '@loambase/osdk-react';
import { SdkGovernanceBar } from './components/SdkGovernanceBar';
import { IsometricMicrogrid25D } from './components/IsometricMicrogrid25D';
import { CloudStressControl } from './components/CloudStressControl';
import { CausalRootCausePanel } from './components/CausalRootCausePanel';
import { TouSurfingMatrix24h } from './components/TouSurfingMatrix24h';
import { DispatchClosurePanel } from './components/DispatchClosurePanel';
import { DirectorController } from './components/DirectorController';
import {
  DISPATCH_PRESETS,
  REDLINE_KW,
  computeMicrogrid24h,
  fmtNum,
  type DispatchParams,
  type DispatchPresetId,
  type EnergyBessUnitRow,
  type EnergyDispatchOrderRow,
  type EnergyLoadClusterRow,
  type EnergyMeterPeriodRow,
  type EnergyParkRow,
  type EnergyPvArrayRow,
  type EnergyTariffSlotRow,
  type EnergyTransformerRow,
  type WarRoomAct,
} from './types';

declare global {
  interface Window {
    __ENERGY_DIRECTOR__?: {
      goToAct: (act: WarRoomAct) => void;
      setCloudDrop: (enabled: boolean) => void;
      setHour: (hour: number) => void;
      setPreset: (preset: Exclude<DispatchPresetId, 'custom'>) => void;
      setDispatchParams: (partial: Partial<DispatchParams>) => void;
      selectEquipment: (id: string | null) => void;
      setClean: (clean: boolean) => void;
      setPlaying: (playing: boolean) => void;
      triggerStagePlan: () => void;
    };
  }
}

export function App() {
  const { context, transportMode } = useHostContext();
  const { getParam, setUrlState } = useUrlState();
  const { launchParams, caseId, shadowMode } = useLaunchParams<{
    act?: number | string;
    cloudDrop?: string | number | boolean;
    clean?: string | boolean;
    director?: string;
  }>();
  const { error: globalError, clearError } = useLoambaseLastError();

  // Phase 1: Single batched query across all 8 energy microgrid objects
  const batchQueries = useMemo(
    () => ({
      parks: { objectName: 'EnergyPark', options: { pageSize: 10 } },
      transformers: { objectName: 'EnergyTransformer', options: { pageSize: 20 } },
      pv: { objectName: 'EnergyPvArray', options: { pageSize: 20 } },
      bess: { objectName: 'EnergyBessUnit', options: { pageSize: 20 } },
      loads: { objectName: 'EnergyLoadCluster', options: { pageSize: 30 } },
      slots: { objectName: 'EnergyTariffSlot', options: { pageSize: 60 } },
      meters: { objectName: 'EnergyMeterPeriod', options: { pageSize: 20 } },
      orders: { objectName: 'EnergyDispatchOrder', options: { pageSize: 30 } },
    }),
    [],
  );
  const batch = useOntologyQueryBatch(batchQueries);
  const parksQ = { records: batch.recordsOf<EnergyParkRow>('parks') };
  const transformersQ = { records: batch.recordsOf<EnergyTransformerRow>('transformers') };
  const pvQ = { records: batch.recordsOf<EnergyPvArrayRow>('pv') };
  const bessQ = { records: batch.recordsOf<EnergyBessUnitRow>('bess') };
  const loadsQ = { records: batch.recordsOf<EnergyLoadClusterRow>('loads') };
  const slotsQ = { records: batch.recordsOf<EnergyTariffSlotRow>('slots') };
  const metersQ = { records: batch.recordsOf<EnergyMeterPeriodRow>('meters'), maskedProperties: batch.maskedOf('meters') };
  const ordersQ = { records: batch.recordsOf<EnergyDispatchOrderRow>('orders') };

  const tariffAgg = useOntologyAggregate('EnergyTariffSlot', {
    groupBy: ['tier'],
    metrics: [
      { propertyApiName: 'price_cny_kwh', op: 'AVG', alias: 'avg_price', windowType: 'SHARE_OF_TOTAL', windowAlias: 'price_share' },
      { propertyApiName: 'base_ev_kw', op: 'SUM', alias: 'sum_ev_kw' },
    ],
  });
  const loadFacets = useOntologyFacets('EnergyLoadCluster', {
    facets: [
      { propertyApiName: 'load_category', excludeSelfFilter: true },
      { propertyApiName: 'dispatch_status' },
    ],
  });
  const transformerSchema = useObjectSchema('EnergyTransformer');

  // Live Ontology Metrics
  const penaltyMetric = useOntologyMetric('EnergyMeterPeriod', 'energy_demand_penalty_cny', {
    where: { period_month: '2026-11' },
  });

  // Director & Interactive War Room State
  const initialAct = (() => {
    const raw = Number(launchParams.act ?? getParam('act') ?? 1);
    return (raw >= 1 && raw <= 4 ? raw : 1) as WarRoomAct;
  })();

  const [act, setAct] = useState<WarRoomAct>(initialAct);
  const [cloudDrop, setCloudDrop] = useState<boolean>(
    () => String(launchParams.cloudDrop ?? getParam('cloudDrop') ?? '0') === '1',
  );
  const [selectedHour, setSelectedHour] = useState<number>(14);
  const [activePreset, setActivePreset] = useState<DispatchPresetId>('baseline');
  const [params, setParams] = useState<DispatchParams>(DISPATCH_PRESETS.baseline.params);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>('TR-MAIN-01');
  const [playing, setPlaying] = useState<boolean>(
    () => (launchParams.director ?? getParam('director')) === 'auto',
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () =>
      String(launchParams.clean ?? getParam('clean') ?? '') === '1' ||
      getParam('clean') === 'true',
  );
  const [caption, setCaption] = useState<string>('2.5D 能源积木沙盘 · 注入 14:00 云团压测或点击设备穿透');
  const [stagedMessage, setStagedMessage] = useState<string>('');
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  // Filter current period (2026-11) ontology records
  const park = parksQ.records[0];
  const pvNov = useMemo(() => pvQ.records.filter((r) => r.period_month === '2026-11'), [pvQ.records]);
  const bessNov = useMemo(() => bessQ.records.filter((r) => r.period_month === '2026-11'), [bessQ.records]);
  const loadsNov = useMemo(() => loadsQ.records.filter((r) => r.period_month === '2026-11'), [loadsQ.records]);
  const meterOct = useMemo(() => metersQ.records.find((r) => r.period_month === '2026-10'), [metersQ.records]);
  const meterNov = useMemo(() => metersQ.records.find((r) => r.period_month === '2026-11'), [metersQ.records]);
  const transformerNov = useMemo(
    () => transformersQ.records.find((r) => r.period_month === '2026-11'),
    [transformersQ.records],
  );

  // Full 24h physics simulation driven directly from EnergyTariffSlot ontology records
  const sim = useMemo(() => computeMicrogrid24h(slotsQ.records, cloudDrop, params), [slotsQ.records, cloudDrop, params]);

  const currentPoint = useMemo(
    () =>
      sim.points.find((p) => p.hour === selectedHour) ??
      sim.points[14] ??
      sim.points[0] ?? {
        hour: selectedHour,
        label: `${String(selectedHour).padStart(2, '0')}:00`,
        tier: 'FLAT' as const,
        tierLabel: '加载中',
        price: 0,
        pvClearKw: 0,
        pvActualKw: 0,
        prodBaseKw: 0,
        pressKw: 0,
        evKw: 0,
        grossLoadKw: 0,
        bessPowerKw: 0,
        netTransformerKw: 0,
        bess1SocPct: 0,
        bess2SocPct: 0,
        avgBessSocPct: 0,
        redlineBreached: false,
        socBreached: false,
        hourlyCostCny: 0,
      },
    [sim.points, selectedHour],
  );

  // Live OMG FEEL Decision Guardrails against real backend DMN engine
  const safetyGuard = useDecisionGuard('energy_demand_safety_guard', {
    objectId: sim.dmnObjectId,
  });
  const diagnosisGuard = useDecisionGuard('energy_cost_spike_diagnosis', {
    objectId: 'PARK-QG-01@2026-11',
  });

  const action = useOntologyAction({
    invalidateObjects: ['EnergyDispatchOrder', 'EnergyLoadCluster', 'EnergyMeterPeriod'],
  });

  const handleSelectPreset = useCallback((id: Exclude<DispatchPresetId, 'custom'>) => {
    setActivePreset(id);
    setParams(DISPATCH_PRESETS[id].params);
    if (id !== 'baseline') {
      setCloudDrop(true);
    }
  }, []);

  const handleChangeParams = useCallback((next: DispatchParams) => {
    setActivePreset('custom');
    setParams(next);
  }, []);

  const handleStagePlan = useCallback(async () => {
    setStagedMessage('');
    const suffix = String(Date.now()).slice(-5);
    try {
      const res = await action.stagePlan({
        planName: `启光零碳园区 Plan B 削峰调度包（峰值压至 ${fmtNum(sim.peakDemandKw)} kW · 月省 ¥${fmtNum(sim.monthlySavingCny)}）`,
        scenario: 'action_plan',
        caseId: caseId || undefined,
        shadowOnly: shadowMode || undefined,
        actions: [
          {
            objectName: 'EnergyDispatchOrder',
            actionName: 'energy_dispatch_bess_schedule',
            purpose: '下发 BESS-02 谷充修复与 12:00 平段补电 24h 储能策略',
            riskLevel: 'HIGH',
            input: {
              order_id: `ORD-EMS-WR-${suffix}`,
              park_id: park?.park_id || 'PARK-QG-01',
              transformer_code: transformerNov?.transformer_code || 'TR-MAIN-01',
              target_unit_id: 'BESS-02',
              period_date: '20261130',
              dispatch_type: 'BESS_FLAT_TOPUP_PEAK_SHAVE',
              schedule_summary: `修复 BESS-02 谷电充至 ${params.bess2ValleySocPct}% + 12:00 平段补电 ${params.bessFlatChargeKw} kW + 14:00 削峰放电 ${params.bessSpikeDischargeKw} kW`,
              bess_flat_charge_kw: params.bessFlatChargeKw,
              ev_throttle_pct: params.evThrottlePct,
              press_shift_min: params.pressShiftMin,
              expected_peak_kw: sim.peakDemandKw,
              expected_saving_cny: sim.monthlySavingCny,
              dispatcher_role: 'ENERGY_DISPATCHER',
              status: 'PROPOSED',
            },
          },
          {
            objectName: 'EnergyLoadCluster',
            actionName: 'energy_throttle_ev_cluster',
            primaryKeyValue: 'LOAD-EV-01@2026-11',
            purpose: '14:00-16:00 尖峰时段园区 EV 超充桩柔性限功',
            riskLevel: 'MEDIUM',
            input: {
              throttle_pct: params.evThrottlePct,
              shift_minutes: 0,
              dispatch_status: 'THROTTLED_ACTIVE',
            },
          },
          {
            objectName: 'EnergyLoadCluster',
            actionName: 'energy_throttle_ev_cluster',
            primaryKeyValue: 'LOAD-PRESS-03@2026-11',
            purpose: '3号重型冲压线换模微移峰 30 分钟（日产量零损失）',
            riskLevel: 'LOW',
            input: {
              throttle_pct: 0,
              shift_minutes: params.pressShiftMin,
              dispatch_status: 'SHIFT_SCHEDULED',
            },
          },
        ],
      });
      if (res.cancelled) {
        setStagedMessage('已取消暂存（可继续微调冲浪参数后重新预演）。');
      } else {
        setStagedMessage(
          `✓ 已通过 DMN 双护栏校验并暂存 3 条 EMS 调度指令（stageId=${res.stageId || 'OK'}），已推送值班调度审批收件箱。`,
        );
      }
    } catch (err) {
      setStagedMessage(`预演提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, caseId, params, park?.park_id, shadowMode, sim.monthlySavingCny, sim.peakDemandKw, transformerNov?.transformer_code]);

  // Auto-Director Choreography
  useEffect(() => {
    clearTimers();
    if (!playing) return;
    const cues: Array<{ delay: number; fn: () => void }> = [
      {
        delay: 0,
        fn: () => {
          setAct(1);
          setCloudDrop(false);
          setSelectedHour(14);
          handleSelectPreset('baseline');
          setCaption('ACT 01 · 2.5D 能源积木沙盘（晴天基准态 · 主变绿区）');
        },
      },
      {
        delay: 4500,
        fn: () => {
          setCloudDrop(true);
          setSelectedHour(14);
          setCaption('RED-TEAM · 注入 14:00 强对流云团 (-65% PV) → 主变飙红 4,860 kW!');
        },
      },
      {
        delay: 10500,
        fn: () => {
          setAct(2);
          setCaption('ACT 02 · 本体多跳归因 · 证伪订单增长，锁定 BESS-02 欠充 + 超充冲压并发');
        },
      },
      {
        delay: 17000,
        fn: () => {
          setAct(3);
          setCloudDrop(true);
          handleSelectPreset('plan_a');
          setSelectedHour(15);
          setCaption('ACT 03 · Plan A 纯储能硬顶 → 15:15 跌穿 15% SoC 红线被 DMN 拦截!');
        },
      },
      {
        delay: 23000,
        fn: () => {
          handleSelectPreset('plan_b');
          setSelectedHour(14);
          setCaption('ACT 03 · Plan B 平段补电+超充限功40%+冲压移峰30m → 4,280 kW 绿区 · 月省 ¥6.72万');
        },
      },
      {
        delay: 29500,
        fn: () => {
          setAct(4);
          setCaption('ACT 04 · 一键暂存 3 条 EMS 调度单，挂起 T+24h 电表回流验真');
        },
      },
      {
        delay: 35500,
        fn: () => {
          setPlaying(false);
          setCaption('演播完成 · 可自由拖动 24h 冲浪参数或按 1–4 切换幕次');
        },
      },
    ];
    timersRef.current = cues.map((c) => window.setTimeout(c.fn, c.delay));
    return clearTimers;
  }, [playing, clearTimers, handleSelectPreset]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        setPlaying(false);
        setAct(Number(e.key) as WarRoomAct);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'c') {
        setCloudDrop((v) => !v);
      } else if (e.key.toLowerCase() === 'h') {
        setDockHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Expose deterministic programmatic DirectorController for Playwright recording & Copilot
  useEffect(() => {
    window.__ENERGY_DIRECTOR__ = {
      goToAct: (next) => {
        setPlaying(false);
        setAct(next);
      },
      setCloudDrop: (enabled) => setCloudDrop(enabled),
      setHour: (hour) => setSelectedHour(Math.max(0, Math.min(23, Math.round(hour)))),
      setPreset: (preset) => handleSelectPreset(preset),
      setDispatchParams: (partial) => {
        setActivePreset('custom');
        setParams((prev) => ({ ...prev, ...partial }));
      },
      selectEquipment: (id) => setSelectedEquipment(id),
      setClean: (clean) => setDockHidden(clean),
      setPlaying: (p) => setPlaying(p),
      triggerStagePlan: () => {
        void handleStagePlan();
      },
    };
    return () => {
      delete window.__ENERGY_DIRECTOR__;
    };
  }, [handleSelectPreset, handleStagePlan]);

  // CLS-safe formatted display values (no hardcoded 48000 fallback)
  const penaltyDisplay = formatMaskedValue(
    (meterNov ?? (penaltyMetric.value !== null ? { demand_penalty_cny: penaltyMetric.value } : undefined)) as unknown as Record<string, unknown> | undefined,
    'demand_penalty_cny',
    metersQ.maskedProperties,
    { fallback: batch.loading ? '…' : '—', formatter: (v) => `¥${fmtNum(Number(v))}` },
  );

  const liveGuardGrade =
    safetyGuard.verdict?.grade ||
    ((safetyGuard.verdict as unknown as { gateTriggered?: { output?: { grade?: string } } })?.gateTriggered?.output
      ?.grade) ||
    sim.guardrailGrade;

  return (
    <div className={`warroom-shell ${dockHidden ? 'clean-mode' : ''}`}>
      <header className="warroom-topbar">
        <div className="brand-group">
          <div className="brand-logo">⚡</div>
          <div>
            <div className="brand-title">
              {park?.park_name || '启光零碳智造工业园'} · 光储充微电网冲浪沙盘
              <span className="brand-tag">2.5D ENERGY TWIN</span>
            </div>
            <div className="brand-sub">
              {transportMode === 'bridge' || transportMode === 'http'
                ? `实时本体连接 · ${context?.workspaceId || 'ws_energy_microgrid'} · 8类设备/电表对象同步`
                : '本地离线预览模式'}
              {shadowMode ? ' · 🛡 Shadow 影子陪跑' : ''}
            </div>
          </div>
        </div>

        <div className="topbar-kpi-strip">
          <div className="tb-kpi">
            <span>主变 15m 峰值 (红线 {fmtNum(REDLINE_KW)})</span>
            <strong className={sim.demandGuardPassed ? 'val-emerald' : 'val-crimson'}>
              {fmtNum(sim.peakDemandKw)} kW
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>上月超容罚金</span>
            <strong className="val-amber">{penaltyDisplay}</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>BESS 最低液位 (底线 15%)</span>
            <strong className={sim.socGuardPassed ? 'val-cyan' : 'val-crimson'}>
              {sim.minBess2SocPct.toFixed(1)}%
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>OMG FEEL 护栏</span>
            <strong className={sim.allGuardrailsPassed ? 'badge-low' : 'badge-critical'}>
              {sim.allGuardrailsPassed ? 'LOW · PASS' : liveGuardGrade}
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
          <button type="button" onClick={clearError}>关闭</button>
        </div>
      )}

      <main className="warroom-stage">
        {act === 1 && (
          <div className="act-grid act1-grid">
            <IsometricMicrogrid25D
              point={currentPoint}
              cloudDrop={cloudDrop}
              pvUnits={pvNov}
              bessUnits={bessNov}
              loadUnits={loadsNov}
              selectedId={selectedEquipment}
              onSelectEquipment={setSelectedEquipment}
            />
            <CloudStressControl
              point={currentPoint}
              sim={sim}
              cloudDrop={cloudDrop}
              selectedHour={selectedHour}
              selectedId={selectedEquipment}
              pvUnits={pvNov}
              bessUnits={bessNov}
              loadUnits={loadsNov}
              onToggleCloudDrop={() => {
                setCloudDrop((v) => !v);
                setSelectedHour(14);
              }}
              onChangeHour={setSelectedHour}
              onSelectEquipment={setSelectedEquipment}
              onNextAct={() => {
                setPlaying(false);
                setAct(2);
              }}
            />
          </div>
        )}

        {act === 2 && (
          <div className="act-grid act2-grid">
            <IsometricMicrogrid25D
              point={currentPoint}
              cloudDrop={true}
              pvUnits={pvNov}
              bessUnits={bessNov}
              loadUnits={loadsNov}
              selectedId={selectedEquipment}
              highlightFaults={true}
              compact={true}
              onSelectEquipment={setSelectedEquipment}
            />
            <CausalRootCausePanel
              meterOct={meterOct}
              meterNov={meterNov}
              pvUnits={pvNov}
              transformerNov={transformerNov}
              slots={slotsQ.records}
              bessUnits={bessNov}
              loadUnits={loadsNov}
              penaltyValue={penaltyMetric.value}
              diagnosisVerdict={diagnosisGuard.verdict}
              onSelectEquipment={setSelectedEquipment}
              onNextAct={() => {
                setPlaying(false);
                setCloudDrop(true);
                handleSelectPreset('plan_b');
                setAct(3);
              }}
            />
          </div>
        )}

        {act === 3 && (
          <div className="act-grid act3-grid">
            <IsometricMicrogrid25D
              point={currentPoint}
              cloudDrop={cloudDrop}
              pvUnits={pvNov}
              bessUnits={bessNov}
              loadUnits={loadsNov}
              selectedId={selectedEquipment}
              compact={true}
              onSelectEquipment={setSelectedEquipment}
            />
            <TouSurfingMatrix24h
              sim={sim}
              params={params}
              activePreset={activePreset}
              selectedHour={selectedHour}
              cloudDrop={cloudDrop}
              dmnVerdict={safetyGuard.verdict}
              submitting={action.submitting}
              stagedMessage={stagedMessage}
              onSelectPreset={handleSelectPreset}
              onChangeParams={handleChangeParams}
              onSelectHour={setSelectedHour}
              onStagePlan={() => void handleStagePlan()}
              onNextAct={() => {
                setPlaying(false);
                setAct(4);
              }}
            />
          </div>
        )}

        {act === 4 && (
          <DispatchClosurePanel
            sim={sim}
            params={params}
            orders={ordersQ.records}
            submitting={action.submitting}
            stagedMessage={stagedMessage}
            onStagePlan={() => void handleStagePlan()}
            onBackToStart={() => {
              setPlaying(false);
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
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleHide={() => setDockHidden(true)}
      />

      <SdkGovernanceBar
        theme="dark"
        primaryObject="EnergyMeterPeriod"
        reasoningTarget="EnergyMeterPeriod.energy_demand_penalty_cny"
        reasoningScenario="energy_microgrid_closed_loop"
        enableWorkflow
        primaryAction={{
          objectName: 'EnergyDispatchOrder',
          actionName: 'energy_dispatch_bess_schedule',
          sampleInput: {
            order_id: 'DRY-EMS-CHECK',
            park_id: park?.park_id || 'PARK-QG-01',
            transformer_code: transformerNov?.transformer_code || 'TR-MAIN-01',
          },
        }}
        selection={{
          objectName: 'EnergyTransformer',
          primaryKey: selectedEquipment || 'TR-MAIN-01',
        }}
        dataAsOf={batch.dataAsOf}
        simulationBadge="前端敏感度计算 · 底表全部来自 SDK + 后端 DMN/因果引擎校验"
        extraBadge={`电价分层 ${tariffAgg.records.length} · 负荷分面 ${loadFacets.bucketsOf('load_category').length} · 主变字段 ${transformerSchema.schema?.properties?.length ?? 0}`}
        presetValue={{ act, cloudDrop, selectedHour, activePreset, params }}
        onLoadPreset={(v) => {
          if (typeof v.act === 'number' && v.act >= 1 && v.act <= 4) setAct(v.act as WarRoomAct);
          if (typeof v.cloudDrop === 'boolean') setCloudDrop(v.cloudDrop);
          if (typeof v.selectedHour === 'number') setSelectedHour(v.selectedHour);
          if (v.params && typeof v.params === 'object') setParams(v.params as DispatchParams);
        }}
      />
    </div>
  );
}
