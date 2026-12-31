import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMaskedValue,
  useDecisionGuard,
  useHostContext,
  useLaunchParams,
  useLoambaseLastError,
  useLoambaseTransport,
  useObjectSchema,
  useOntologyAction,
  useOntologyAggregate,
  useOntologyFacets,
  useOntologyQueryBatch,
  useOntologyTraverse,
  useTreeView,
  useUrlState,
  type DecisionVerdictResult,
} from '@loambase/osdk-react';
import { SdkGovernanceBar } from './components/SdkGovernanceBar';
import { SemanticZoomGalaxy } from './components/SemanticZoomGalaxy';
import { ContagionDominoPlayer } from './components/ContagionDominoPlayer';
import { EdgeSurgeryPanel } from './components/EdgeSurgeryPanel';
import { ActionClosurePanel } from './components/ActionClosurePanel';
import { DirectorController } from './components/DirectorController';
import {
  STRATEGY_PRESETS,
  computeDominoAtDay,
  computeSurgeryOutcome,
  fmtYiOrWan,
  type FinCollateralRow,
  type FinCommercialBillRow,
  type FinCreditFacilityRow,
  type FinEntityRow,
  type FinGuaranteeRow,
  type FinPersonRow,
  type FinRiskEventRow,
  type FinRiskTicketRow,
  type StrategyPreset,
  type SurgeryState,
  type WarRoomAct,
} from './types';

declare global {
  interface Window {
    __FIN_DIRECTOR__?: {
      goToAct: (act: WarRoomAct) => void;
      setZoomLevel: (zoom: number) => void;
      selectEntity: (entityId: string) => void;
      setDominoDay: (day: number) => void;
      setDominoPlaying: (playing: boolean) => void;
      setStrategy: (preset: Exclude<StrategyPreset, 'custom'>) => void;
      toggleSurgery: (
        flag: 'freezeShellLimits' | 'severTriangleLoop' | 'swapCoreCollateral' | 'extendHealthy60d',
        value?: boolean,
      ) => void;
      setClsPreview: (masked: boolean) => void;
      setPlaying: (playing: boolean) => void;
      setClean: (clean: boolean) => void;
      triggerStagePlan: () => void;
    };
  }
}

export function App() {
  const { context, transportMode } = useHostContext();
  const transport = useLoambaseTransport();
  const { getParam, setUrlState } = useUrlState();
  const { launchParams, caseId, shadowMode } = useLaunchParams<{
    act?: number | string;
    director?: string;
    clean?: string | boolean;
  }>();
  const { error: globalError, clearError } = useLoambaseLastError();

  // Phase 1: Single batched query across all 8 financial contagion objects
  const batchQueries = useMemo(
    () => ({
      entities: { objectName: 'FinEntity', options: { pageSize: 50 } },
      persons: { objectName: 'FinPerson', options: { pageSize: 20 } },
      facilities: { objectName: 'FinCreditFacility', options: { pageSize: 60 } },
      guarantees: { objectName: 'FinGuarantee', options: { pageSize: 40 } },
      bills: { objectName: 'FinCommercialBill', options: { pageSize: 40 } },
      collaterals: { objectName: 'FinCollateral', options: { pageSize: 40 } },
      events: { objectName: 'FinRiskEvent', options: { pageSize: 20 } },
      tickets: { objectName: 'FinRiskTicket', options: { pageSize: 30 } },
    }),
    [],
  );
  const batch = useOntologyQueryBatch(batchQueries);
  const entitiesQ = { records: batch.recordsOf<FinEntityRow>('entities') };
  const personsQ = { records: batch.recordsOf<FinPersonRow>('persons'), maskedProperties: batch.maskedOf('persons') };
  const facilitiesQ = { records: batch.recordsOf<FinCreditFacilityRow>('facilities') };
  const guaranteesQ = { records: batch.recordsOf<FinGuaranteeRow>('guarantees') };
  const billsQ = { records: batch.recordsOf<FinCommercialBillRow>('bills') };
  const collateralsQ = { records: batch.recordsOf<FinCollateralRow>('collaterals') };
  const eventsQ = { records: batch.recordsOf<FinRiskEventRow>('events') };
  const ticketsQ = { records: batch.recordsOf<FinRiskTicketRow>('tickets') };
  const personSchema = useObjectSchema('FinPerson');

  const diagnosisGuard = useDecisionGuard('fin_hidden_group_diagnosis', {
    objectId: 'ENT-TRADE-09',
  });
  const baseGuardrail = useDecisionGuard('fin_concentration_guardrail', {
    objectId: 'ENT-TRADE-09',
  });

  const action = useOntologyAction({
    invalidateObjects: ['FinCreditFacility', 'FinRiskTicket', 'FinEntity'],
  });

  // 4-Act Interactive & Director Choreography State
  const initialAct = (() => {
    const raw = Number(launchParams.act ?? getParam('act') ?? 1);
    return (raw >= 1 && raw <= 4 ? raw : 1) as WarRoomAct;
  })();
  const [act, setAct] = useState<WarRoomAct>(initialAct);
  const [zoomLevel, setZoomLevel] = useState<number>(1.38);
  const [selectedEntityId, setSelectedEntityId] = useState<string>('ENT-TRADE-09');
  const [dominoDay, setDominoDay] = useState<number>(60);
  const [dominoPlaying, setDominoPlaying] = useState<boolean>(false);
  const [surgery, setSurgery] = useState<SurgeryState>(STRATEGY_PRESETS.plan_b);
  const [activePreset, setActivePreset] = useState<StrategyPreset>('plan_b');
  const [clsSimulateMasked, setClsSimulateMasked] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(
    () => (launchParams.director ?? getParam('director')) === 'auto',
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () =>
      String(launchParams.clean ?? getParam('clean') ?? '') === '1' ||
      getParam('clean') === 'true',
  );

  // Real server-enforced CLS detection (no fake frontend '***' overwrite)
  const schemaMaskedCount = useMemo(
    () => (personSchema.schema?.properties ?? []).filter((p) => Boolean(p.masked)).length,
    [personSchema.schema],
  );
  const serverClsActive = Object.keys(personsQ.maskedProperties).length > 0 || schemaMaskedCount > 0;
  useEffect(() => {
    if (serverClsActive) setClsSimulateMasked(true);
  }, [serverClsActive]);

  // Phase 2/3: Live graph traversal, equity tree view, exposure buckets, and facets
  const traverseGraph = useOntologyTraverse('FinEntity', {
    primaryKey: selectedEntityId || 'ENT-TRADE-09',
    direction: 'BOTH',
    maxDepth: 3,
    maxNodes: 60,
    maxEdges: 120,
  });
  const equityTree = useTreeView({
    rootObjectName: 'FinEntity',
    rootInstanceId: selectedEntityId || 'ENT-TRADE-09',
    linkName: 'fin_equity_holding',
    depthLimit: 4,
  });
  const exposureBuckets = useOntologyAggregate('FinCreditFacility', {
    where: { period_month: '2026-11' },
    groupBy: [
      {
        propertyApiName: 'penetrated_exposure_amt',
        alias: 'exp_tier',
        buckets: [
          { label: '<3000万', max: 3000 },
          { label: '3000-8000万', min: 3000, max: 8000 },
          { label: '>8000万', min: 8000 },
        ],
      },
    ],
    metrics: [
      {
        propertyApiName: 'penetrated_exposure_amt',
        op: 'SUM',
        alias: 'sum_exp',
        windowType: 'SHARE_OF_TOTAL',
        windowAlias: 'exp_share',
      },
    ],
  });
  const entityFacets = useOntologyFacets('FinEntity', {
    facets: [
      { propertyApiName: 'cluster_code', excludeSelfFilter: true },
      { propertyApiName: 'risk_status' },
    ],
  });
  const [caption, setCaption] = useState<string>('语义缩放星系穿透 · 滚轮缩放揭示隐形三角互保环（¥2.45 亿）');
  const [stagedMessage, setStagedMessage] = useState<string>('');
  const [liveCounterfactualGuard, setLiveCounterfactualGuard] = useState<DecisionVerdictResult | null>(null);
  const directorTimersRef = useRef<number[]>([]);

  const clearDirectorTimers = useCallback(() => {
    for (const id of directorTimersRef.current) window.clearTimeout(id);
    directorTimersRef.current = [];
  }, []);

  const eastEntities = useMemo(
    () => entitiesQ.records.filter((e) => e.cluster_code === 'EAST_COMMODITY'),
    [entitiesQ.records],
  );
  const facilitiesNov = useMemo(
    () => facilitiesQ.records.filter((f) => f.period_month === '2026-11' && f.cluster_code === 'EAST_COMMODITY'),
    [facilitiesQ.records],
  );
  const guaranteesNov = useMemo(
    () => guaranteesQ.records.filter((g) => g.period_month === '2026-11'),
    [guaranteesQ.records],
  );
  const billsNov = useMemo(
    () => billsQ.records.filter((b) => b.period_month === '2026-11'),
    [billsQ.records],
  );
  const collateralsNov = useMemo(
    () => collateralsQ.records.filter((c) => c.period_month === '2026-11'),
    [collateralsQ.records],
  );

  const domino = useMemo(
    () => computeDominoAtDay(eastEntities, facilitiesNov, dominoDay),
    [eastEntities, facilitiesNov, dominoDay],
  );
  const outcome = useMemo(
    () => computeSurgeryOutcome(eastEntities, facilitiesNov, surgery),
    [eastEntities, facilitiesNov, surgery],
  );

  // Live Counterfactual OMG FEEL Evaluation whenever surgery state changes
  useEffect(() => {
    let cancelled = false;
    const evalLive = async () => {
      try {
        const res = await transport.evaluateDecision('fin_concentration_guardrail', {
          objectId: 'ENT-TRADE-09',
          sourceObject: {
            entity_id: 'ENT-TRADE-09',
            entity_name: `华东晟达大宗贸易(${activePreset})`,
            penetrated_exposure_amt: outcome.penetratedExposureWan,
            expected_credit_loss_amt: outcome.eclWan,
            collateral_coverage_pct: outcome.collateralCoveragePct,
            guarantee_circle_ratio: outcome.circleLeverageRatio,
          },
          includeDrillDown: true,
        });
        if (!cancelled) setLiveCounterfactualGuard(res);
      } catch {
        // Keep base verdict if offline/cancelled
      }
    };
    void evalLive();
    return () => {
      cancelled = true;
    };
  }, [
    transport,
    activePreset,
    outcome.penetratedExposureWan,
    outcome.eclWan,
    outcome.collateralCoveragePct,
    outcome.circleLeverageRatio,
  ]);

  const totalPenetratedNov = useMemo(
    () => facilitiesNov.reduce((s, f) => s + Number(f.penetrated_exposure_amt || 0), 0),
    [facilitiesNov],
  );
  const totalBaselineEclNov = useMemo(
    () => facilitiesNov.reduce((s, f) => s + Number(f.expected_credit_loss_amt || 0), 0),
    [facilitiesNov],
  );
  const coreDirectNov = useMemo(
    () => Number(facilitiesNov.find((f) => f.entity_id === 'ENT-TRADE-09')?.direct_exposure_amt ?? 0),
    [facilitiesNov],
  );

  // Real server-enforced CLS display (zero fake frontend '***' overwrite)
  const leadPerson = personsQ.records.find((p) => p.person_id === 'FIN-PER-01') ?? personsQ.records[0];
  const clsMaskedIdPreview = formatMaskedValue(
    leadPerson as unknown as Record<string, unknown> | undefined,
    'id_card_no',
    personsQ.maskedProperties,
    { fallback: '—' },
  );

  const handleSelectPreset = useCallback((preset: Exclude<StrategyPreset, 'custom'>) => {
    setActivePreset(preset);
    setSurgery({
      ...STRATEGY_PRESETS[preset],
      severedEdgeIds: [...STRATEGY_PRESETS[preset].severedEdgeIds],
    });
  }, []);

  const handleToggleSurgeryFlag = useCallback(
    (
      flag: 'freezeShellLimits' | 'severTriangleLoop' | 'swapCoreCollateral' | 'extendHealthy60d',
      explicit?: boolean,
    ) => {
      setActivePreset('custom');
      setSurgery((prev) => {
        const nextVal = explicit !== undefined ? explicit : !prev[flag];
        const next: SurgeryState = {
          ...prev,
          blanketPull: false,
          [flag]: nextVal,
        };
        if (flag === 'severTriangleLoop') {
          next.severedEdgeIds = nextVal
            ? ['GUA-TRI-01', 'GUA-TRI-02', 'GUA-TRI-03', 'GUA-UP-01', 'GUA-UP-02']
            : [];
        }
        return next;
      });
    },
    [],
  );

  const handleToggleEdgeCut = useCallback((shortId: string) => {
    setActivePreset('custom');
    setSurgery((prev) => {
      const exists = prev.severedEdgeIds.includes(shortId);
      const nextEdges = exists
        ? prev.severedEdgeIds.filter((id) => id !== shortId)
        : [...prev.severedEdgeIds, shortId];
      return {
        ...prev,
        blanketPull: false,
        severedEdgeIds: nextEdges,
        severTriangleLoop: nextEdges.length >= 3,
      };
    });
  }, []);

  const handleStagePlan = useCallback(async () => {
    setStagedMessage('');
    const suffix = String(Date.now()).slice(-5);
    try {
      const res = await action.stagePlan({
        planName: `Plan B 精准外科斩链方案（减损 ${fmtYiOrWan(outcome.savedEclWan)} · 锁死 ≤ ${outcome.infectedCount} 家）`,
        scenario: 'action_plan',
        caseId: caseId || undefined,
        shadowOnly: shadowMode || undefined,
        actions: [
          {
            objectName: 'FinCreditFacility',
            actionName: 'fin_freeze_credit_limit',
            primaryKeyValue: 'FAC-ENT-SHELL-01-202611',
            purpose: '冻结启航供应链及关联壳公司未用授信额度（合计 ¥6,200万）',
            riskLevel: 'HIGH',
            input: {
              unused_limit_amt: 0,
              facility_status: 'FROZEN',
              expected_credit_loss_amt: 650,
            },
          },
          {
            objectName: 'FinRiskTicket',
            actionName: 'fin_dispatch_risk_ticket',
            purpose: '斩断三角互保链并置换上游优质制造厂独立核心应收质押',
            riskLevel: 'HIGH',
            input: {
              ticket_id: `TKT-FIN-SWAP-${suffix}`,
              entity_id: 'ENT-MFG-01',
              facility_id: 'FAC-ENT-MFG-01-202611',
              ticket_type: 'SEVER_GUARANTEE_SWAP_COLLATERAL',
              proposal_summary: `依据星系沙盘 Plan B 外科推演：斩断三角互保环，为华润特钢/浙东铜箔置换国家电网与宁德时代独立核心应收质押并授予60天展期，压降ECL至 ${fmtYiOrWan(outcome.eclWan)}。`,
              expected_saved_ecl_amt: 4500,
              owner_role: 'RISK_COMMITTEE',
              period_month: '2026-11',
              period_date: '20261130',
            },
          },
          {
            objectName: 'FinRiskTicket',
            actionName: 'fin_dispatch_risk_ticket',
            purpose: '对华东晟达贸易及壳公司核心存货仓单发起司法首封保全',
            riskLevel: 'MEDIUM',
            input: {
              ticket_id: `TKT-FIN-LEGAL-${suffix}`,
              entity_id: 'ENT-TRADE-09',
              facility_id: 'FAC-ENT-TRADE-09-202611',
              ticket_type: 'LEGAL_PRESERVATION',
              proposal_summary: '针对 ENT-TRADE-09 及共控壳公司仓单资产发起司法首封保全，自动流转风控委员会双人防自审审批流。',
              expected_saved_ecl_amt: 2200,
              owner_role: 'LEGAL_DIRECTOR',
              period_month: '2026-11',
              period_date: '20261130',
            },
          },
        ],
      });
      if (res.cancelled) {
        setStagedMessage('已取消暂存提交（可继续在星系沙盘点边微调方案）。');
      } else {
        setStagedMessage(
          `✓ 已成功预演并暂存 3 项外科止损执行令（stageId=${res.stageId || 'OK'}），已推送风控委员会双人防自审收件箱。`,
        );
      }
    } catch (err) {
      setStagedMessage(`预演提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, caseId, outcome.eclWan, outcome.infectedCount, outcome.savedEclWan, shadowMode]);

  // Auto-Director Choreography
  useEffect(() => {
    clearDirectorTimers();
    if (!playing) return;
    const cues: Array<{ delay: number; fn: () => void }> = [
      { delay: 0, fn: () => { setAct(1); setZoomLevel(0.75); setCaption('ACT 01 · 宏观 4 大产业集群星云 · 华东大宗贸易簇边缘红点告警'); } },
      { delay: 4500, fn: () => { setZoomLevel(1.45); setSelectedEntityId('ENT-TRADE-09'); setCaption('SEMANTIC ZOOM · 中观穿透浮现共控人赵振宇与紫色三角交叉互保环（¥2.45 亿）'); } },
      { delay: 9500, fn: () => { setZoomLevel(2.15); setSelectedEntityId('ENT-SHELL-01'); setCaption('MICRO PENETRATION · 微观穿透壳公司未用授信与押品覆盖缺口'); } },
      { delay: 14500, fn: () => { setAct(2); setDominoDay(0); setDominoPlaying(true); setCaption('ACT 02 · 引爆 ENT-TRADE-09 违约源 · T+0d → T+60d 传染 14 家主体，ECL 冲至 ¥1.38 亿'); } },
      { delay: 23500, fn: () => { setDominoPlaying(false); setDominoDay(60); } },
      { delay: 26000, fn: () => { setAct(3); handleSelectPreset('plan_a'); setCaption('ACT 03 · 反面教材 Plan A 全链抽贷 · 误杀 9 家健康制造厂，触发 DMN 红线拦截'); } },
      { delay: 32000, fn: () => { handleSelectPreset('plan_b'); setCaption('ACT 03 · 手术刀点边斩链 Plan B · 传染锁死 ≤ 3 家，净减损 ¥1.09 亿，DMN 全绿'); } },
      { delay: 39000, fn: () => { setAct(4); setClsSimulateMasked(true); setCaption('ACT 04 · 受控执行 stageActionPlan + CLS 实控人 PII 脱敏双人审批闭环'); } },
      { delay: 46000, fn: () => { setPlaying(false); setCaption('自动导演演示已完成 · 可自由点击星系/边线交互或按 1-4 切换'); } },
    ];
    directorTimersRef.current = cues.map((c) => window.setTimeout(c.fn, c.delay));
    return clearDirectorTimers;
  }, [playing, clearDirectorTimers, handleSelectPreset]);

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
      } else if (e.key.toLowerCase() === 'h') {
        setDockHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Expose deterministic programmatic DirectorController hook
  useEffect(() => {
    window.__FIN_DIRECTOR__ = {
      goToAct: (next) => {
        setPlaying(false);
        setDominoPlaying(false);
        setAct(next);
      },
      setZoomLevel: (z) => setZoomLevel(Math.max(0.55, Math.min(2.6, z))),
      selectEntity: (id) => setSelectedEntityId(id),
      setDominoDay: (day) => setDominoDay(Math.max(0, Math.min(90, day))),
      setDominoPlaying: (p) => setDominoPlaying(p),
      setStrategy: (preset) => handleSelectPreset(preset),
      toggleSurgery: (flag, val) => handleToggleSurgeryFlag(flag, val),
      setClsPreview: (masked) => setClsSimulateMasked(masked),
      setPlaying: (p) => setPlaying(p),
      setClean: (c) => setDockHidden(c),
      triggerStagePlan: () => {
        void handleStagePlan();
      },
    };
    return () => {
      delete window.__FIN_DIRECTOR__;
    };
  }, [handleSelectPreset, handleStagePlan, handleToggleSurgeryFlag]);

  const currentEclDisplay = act === 2 ? domino.eclWan : act >= 3 ? outcome.eclWan : totalBaselineEclNov;
  const activeGuardBadge =
    act >= 3
      ? outcome.dmnGrade
      : baseGuardrail.verdict?.grade || '—';
  const treeNodeCount = Array.isArray((equityTree.data as { nodes?: unknown[]; tree?: unknown[] } | null)?.nodes)
    ? ((equityTree.data as { nodes: unknown[] }).nodes.length)
    : Array.isArray((equityTree.data as { tree?: unknown[] } | null)?.tree)
      ? ((equityTree.data as { tree: unknown[] }).tree.length)
      : 0;

  return (
    <div className={`warroom-shell ${dockHidden ? 'clean-mode' : ''}`}>
      <header className="warroom-topbar">
        <div className="brand-group">
          <div className="brand-logo">澄明</div>
          <div>
            <div className="brand-title">
              产业金融担保链星系穿透 × 多米诺违约传染沙盘
              <span className="brand-tag">FIN CONTAGION GALAXY</span>
            </div>
            <div className="brand-sub">
              {transportMode === 'bridge' || transportMode === 'http'
                ? `实时本体连接 · ${context?.workspaceId || 'ws_fin_contagion'} · 8 本体 / 12 因果关联边`
                : '本地开发预览模式 · fin-contagion-core-v1'}
              {shadowMode ? ' · 🛡 Shadow 模式' : ''}
            </div>
          </div>
        </div>

        <div className="topbar-kpi-strip">
          <div className="tb-kpi">
            <span>账面直贷 (ENT-TRADE-09)</span>
            <strong className="val-amber">{fmtYiOrWan(coreDirectNov)}</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>4 跳穿透总敞口</span>
            <strong className="val-violet">{fmtYiOrWan(totalPenetratedNov)} (8.2×)</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>当前预期损失 ECL</span>
            <strong className={currentEclDisplay <= 3500 ? 'val-emerald' : 'val-crimson'}>
              {fmtYiOrWan(currentEclDisplay)}
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>DMN 集中度护栏</span>
            <strong className={activeGuardBadge === 'LOW' ? 'badge-safe' : 'badge-critical'}>
              {activeGuardBadge}
            </strong>
          </div>
          <div className="tb-divider" />
          <span
            className={`cls-topbar-pill ${serverClsActive ? 'is-masked' : ''}`}
            title="实时读取后端 FinPerson CLS 列级脱敏与 Schema masked 标记（已移除前端伪造掩码）"
          >
            {serverClsActive ? `🔒 后端 CLS 生效 (${clsMaskedIdPreview})` : `🛡 Schema CLS字段:${schemaMaskedCount} · 当前角色可读`}
          </span>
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

      <main className="warroom-stage">
        {act === 1 && (
          <SemanticZoomGalaxy
            entities={entitiesQ.records}
            persons={personsQ.records}
            personMaskedProps={personsQ.maskedProperties}
            facilitiesNov={facilitiesNov}
            guaranteesNov={guaranteesNov}
            billsNov={billsNov}
            collateralsNov={collateralsNov}
            zoomLevel={zoomLevel}
            onZoomLevelChange={setZoomLevel}
            selectedEntityId={selectedEntityId}
            onSelectEntity={setSelectedEntityId}
            clsSimulateMasked={clsSimulateMasked}
            onOpenObject360={(obj, pk) => {
              void transport.openObject360(obj, pk);
            }}
            onNextAct={() => {
              setPlaying(false);
              setAct(2);
            }}
          />
        )}

        {act === 2 && (
          <ContagionDominoPlayer
            eastEntities={eastEntities}
            facilitiesNov={facilitiesNov}
            guaranteesNov={guaranteesNov}
            billsNov={billsNov}
            riskEvents={eventsQ.records}
            dominoDay={dominoDay}
            dominoPlaying={dominoPlaying}
            onDominoDayChange={setDominoDay}
            onToggleDominoPlay={() => setDominoPlaying((p) => !p)}
            diagnosisVerdict={diagnosisGuard.verdict}
            onNextAct={() => {
              setPlaying(false);
              setDominoPlaying(false);
              setAct(3);
            }}
          />
        )}

        {act === 3 && (
          <EdgeSurgeryPanel
            eastEntities={eastEntities}
            guaranteesNov={guaranteesNov}
            surgery={surgery}
            activePreset={activePreset}
            outcome={outcome}
            liveGuardrailVerdict={liveCounterfactualGuard}
            onSelectPreset={handleSelectPreset}
            onToggleSurgeryFlag={(f) => handleToggleSurgeryFlag(f)}
            onToggleEdgeCut={handleToggleEdgeCut}
            onNextAct={() => {
              setPlaying(false);
              setAct(4);
            }}
          />
        )}

        {act === 4 && (
          <ActionClosurePanel
            persons={personsQ.records}
            personMaskedProps={personsQ.maskedProperties}
            tickets={ticketsQ.records}
            outcome={outcome}
            clsSimulateMasked={clsSimulateMasked}
            onToggleClsPreview={() => setClsSimulateMasked((m) => !m)}
            submitting={action.submitting}
            stagedMessage={stagedMessage}
            onStagePlan={() => void handleStagePlan()}
            onBackToStart={() => {
              setPlaying(false);
              setAct(1);
              setZoomLevel(1.38);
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
          setDominoPlaying(false);
          setAct(next);
          void setUrlState({ act: String(next) }, { replace: true });
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleHide={() => setDockHidden(true)}
      />

      <SdkGovernanceBar
        theme="dark"
        primaryObject="FinCreditFacility"
        reasoningTarget="FinCreditFacility.fin_expected_credit_loss"
        reasoningScenario="fin_contagion_closed_loop"
        enableWorkflow
        primaryAction={{
          objectName: 'FinCreditFacility',
          actionName: 'fin_freeze_credit_limit',
          sampleInput: {
            facility_status: 'FROZEN',
            unused_limit_amt: 0,
          },
        }}
        selection={{
          objectName: 'FinEntity',
          primaryKey: selectedEntityId,
        }}
        dataAsOf={batch.dataAsOf}
        simulationBadge="前端敏感度计算 · 底表全部来自 SDK + 后端 DMN/因果引擎校验"
        extraBadge={`Traverse ${traverseGraph.nodes.length}N/${traverseGraph.edges.length}E · 股权树 ${treeNodeCount} · 敞口桶 ${exposureBuckets.records.length} · 集群分面 ${entityFacets.bucketsOf('cluster_code').length}`}
        presetValue={{ act, selectedEntityId, zoomLevel, dominoDay, activePreset }}
        onLoadPreset={(v) => {
          if (typeof v.act === 'number' && v.act >= 1 && v.act <= 4) setAct(v.act as WarRoomAct);
          if (typeof v.selectedEntityId === 'string') setSelectedEntityId(v.selectedEntityId);
          if (typeof v.zoomLevel === 'number') setZoomLevel(v.zoomLevel);
          if (typeof v.dominoDay === 'number') setDominoDay(v.dominoDay);
        }}
      />
    </div>
  );
}
