import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMaskedValue,
  useDecisionGuard,
  useGanttView,
  useHostContext,
  useLaunchParams,
  useLoambaseLastError,
  useLoambaseTransport,
  useOntologyAction,
  useOntologyFacets,
  useOntologyQueryBatch,
  useTimelineView,
  useUrlState,
} from '@loambase/osdk-react';
import { CorridorSandtable } from './components/CorridorSandtable';
import { OntologyGlassStack } from './components/OntologyGlassStack';
import { CausalRippleTimeline, type TimelineViewEvent } from './components/CausalRippleTimeline';
import { FeasibilityContourMap } from './components/FeasibilityContourMap';
import { ParallelUniverseCurtain } from './components/ParallelUniverseCurtain';
import { RewindContractBridge } from './components/RewindContractBridge';
import { DirectorController } from './components/DirectorController';
import { SdkGovernanceBar } from './components/SdkGovernanceBar';
import {
  PLAN_PRESETS,
  computeSimulation,
  fmtWan,
  type InfraChangeClaimRow,
  type InfraContractRow,
  type InfraCostVarianceRow,
  type InfraEconPeriodRow,
  type InfraGovernanceTicketRow,
  type InfraProjectRow,
  type RecoveryLevers,
  type WarRoomAct,
} from './types';

declare global {
  interface Window {
    __INFRA_DIRECTOR__?: {
      goToAct: (act: WarRoomAct) => void;
      setZoomedProject: (code: string | null) => void;
      setTimelineStep: (step: number) => void;
      setXrayOpen: (open: boolean) => void;
      setLevers: (levers: Partial<RecoveryLevers>) => void;
      setCurtain: (pct: number) => void;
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
    projectCode?: string;
  }>();
  const { error: globalError, clearError } = useLoambaseLastError();

  // Phase 1: Single batched query across all 6 ontology objects
  const batchQueries = useMemo(
    () => ({
      projects: { objectName: 'InfraProject', options: { pageSize: 20 } },
      periods: { objectName: 'InfraEconPeriod', options: { pageSize: 50 } },
      variances: { objectName: 'InfraCostVariance', options: { pageSize: 50 } },
      claims: { objectName: 'InfraChangeClaim', options: { pageSize: 50 } },
      contracts: { objectName: 'InfraContract', options: { pageSize: 50 } },
      tickets: { objectName: 'InfraGovernanceTicket', options: { pageSize: 50 } },
    }),
    [],
  );
  const batch = useOntologyQueryBatch(batchQueries);

  const projectFacets = useOntologyFacets('InfraProject', {
    facets: [
      { propertyApiName: 'region_code', excludeSelfFilter: true },
      { propertyApiName: 'project_type' },
    ],
  });

  // Director & interactive choreography state
  const initialAct = (() => {
    const raw = Number(launchParams.act ?? getParam('act') ?? 1);
    return (raw >= 1 && raw <= 4 ? raw : 1) as WarRoomAct;
  })();
  const [act, setAct] = useState<WarRoomAct>(initialAct);
  const [zoomedProject, setZoomedProject] = useState<string | null>(
    () => (typeof launchParams.projectCode === 'string' ? launchParams.projectCode : getParam('projectCode') || null),
  );
  const [timelineStep, setTimelineStep] = useState<number>(3);
  const [xrayOpen, setXrayOpen] = useState<boolean>(false);
  const [mediaAssets, setMediaAssets] = useState<Array<Record<string, unknown>>>([]);
  const [mediaLoading, setMediaLoading] = useState<boolean>(false);
  const [levers, setLevers] = useState<RecoveryLevers>(PLAN_PRESETS[1]!.levers);
  const [activePreset, setActivePreset] = useState<'plan_a' | 'plan_b' | 'plan_c' | 'custom'>('plan_b');
  const [curtainPct, setCurtainPct] = useState<number>(36);
  const [playing, setPlaying] = useState<boolean>(
    () => (launchParams.director ?? getParam('director')) === 'auto',
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () =>
      String(launchParams.clean ?? getParam('clean') ?? '') === '1' ||
      getParam('clean') === 'true',
  );
  const [caption, setCaption] = useState<string>('2.5D 工程走廊态势 · 点击西秦岭一标或启动自动导演');
  const [stagedMessage, setStagedMessage] = useState<string>('');
  const directorTimersRef = useRef<number[]>([]);

  const clearDirectorTimers = useCallback(() => {
    for (const id of directorTimersRef.current) window.clearTimeout(id);
    directorTimersRef.current = [];
  }, []);

  const projects = batch.recordsOf<InfraProjectRow>('projects');
  const periods = batch.recordsOf<InfraEconPeriodRow>('periods');
  const variances = batch.recordsOf<InfraCostVarianceRow>('variances');
  const claims = batch.recordsOf<InfraChangeClaimRow>('claims');
  const contracts = batch.recordsOf<InfraContractRow>('contracts');
  const tickets = batch.recordsOf<InfraGovernanceTicketRow>('tickets');
  const periodsMasked = batch.maskedOf('periods');

  const ganttView = useGanttView({
    taskObjectName: 'InfraProject',
    taskNameField: 'project_name',
    startDateField: 'start_date',
    endDateField: 'plan_end_date',
  });
  const timelineView = useTimelineView({
    subjectObjectName: 'InfraProject',
    subjectInstanceId: zoomedProject || projects[0]?.project_code || 'PRJ-TUN-01',
    sources: [
      {
        linkName: 'infra_project_has_contract',
        objectName: 'InfraContract',
        timestampField: 'signed_date',
        titleField: 'contract_name',
        label: '合同签约',
      },
      {
        linkName: 'infra_project_has_econ_period',
        objectName: 'InfraEconPeriod',
        timestampField: 'period_date',
        titleField: 'period_month',
        label: '经济核算',
      },
      {
        linkName: 'infra_project_has_ticket',
        objectName: 'InfraGovernanceTicket',
        timestampField: 'period_date',
        titleField: 'ticket_type',
        label: '治理工单',
      },
    ],
  });

  const timelineEvents = useMemo<TimelineViewEvent[]>(() => {
    const raw = timelineView.data;
    if (!raw) return [];
    const list = (raw.events ?? raw.items ?? raw.timeline ?? []) as unknown;
    return Array.isArray(list) ? (list as TimelineViewEvent[]) : [];
  }, [timelineView.data]);

  const ganttCount = useMemo(() => {
    const raw = ganttView.data;
    if (!raw) return 0;
    const list = (raw.tasks ?? raw.items ?? raw.records ?? []) as unknown;
    return Array.isArray(list) ? list.length : 0;
  }, [ganttView.data]);

  const periodsNov = useMemo(
    () => periods.filter((r) => r.period_month === '2026-11'),
    [periods],
  );
  const periodsOct = useMemo(
    () => periods.filter((r) => r.period_month === '2026-10'),
    [periods],
  );
  const tunNov = useMemo<InfraEconPeriodRow | null>(
    () =>
      periodsNov.find((r) => r.project_code === 'PRJ-TUN-01') ??
      periods.find((r) => r.project_code === 'PRJ-TUN-01') ??
      periodsNov[0] ??
      periods[0] ??
      null,
    [periodsNov, periods],
  );

  const highRiskContract = useMemo(
    () =>
      contracts.find((c) => c.contract_no === 'CON-SUB-2026-088') ??
      contracts
        .slice()
        .sort((a, b) => Number(b.over_budget_amt || 0) - Number(a.over_budget_amt || 0))[0],
    [contracts],
  );

  useEffect(() => {
    if (!xrayOpen || !transport.media?.list || !highRiskContract?.contract_no) return;
    let cancelled = false;
    setMediaLoading(true);
    transport.media
      .list('InfraContract', highRiskContract.contract_no)
      .then((res) => {
        if (!cancelled) setMediaAssets(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setMediaAssets([]);
      })
      .finally(() => {
        if (!cancelled) setMediaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [xrayOpen, transport, highRiskContract?.contract_no]);

  const scorecardGuard = useDecisionGuard('infra_econ_health_scorecard', {
    objectId: tunNov?.econ_key || 'PRJ-TUN-01@2026-11',
  });
  const rootCauseGuard = useDecisionGuard('infra_econ_root_cause_diagnosis', {
    objectId: tunNov?.econ_key || 'PRJ-TUN-01@2026-11',
  });

  const action = useOntologyAction({
    invalidateObjects: ['InfraGovernanceTicket', 'InfraEconPeriod'],
  });

  const subOverrun = Number(
    variances.find(
      (v) => v.project_code === 'PRJ-TUN-01' && v.period_month === '2026-11' && v.cost_category === 'SUBCONTRACT',
    )?.cost_overrun_amt ?? 0,
  );
  const matOverrun = Number(
    variances.find(
      (v) => v.project_code === 'PRJ-TUN-01' && v.period_month === '2026-11' && v.cost_category === 'MATERIAL',
    )?.cost_overrun_amt ?? 0,
  );

  const outcome = useMemo(
    () => (tunNov ? computeSimulation(tunNov, levers, subOverrun, matOverrun) : null),
    [tunNov, levers, subOverrun, matOverrun],
  );

  const marginDisplay = tunNov
    ? formatMaskedValue(
        tunNov as unknown as Record<string, unknown>,
        'gross_margin_pct',
        periodsMasked,
        { formatter: (v) => `${v}%` },
      )
    : batch.loading
      ? '…'
      : '—';

  const totalErosionNov = useMemo(
    () => periodsNov.reduce((sum, r) => sum + (Number(r.margin_erosion_amt) || 0), 0),
    [periodsNov],
  );
  const totalTwoFundsNov = useMemo(
    () => periodsNov.reduce((sum, r) => sum + (Number(r.two_funds_total_amt) || 0), 0),
    [periodsNov],
  );

  const handleSetAct = useCallback(
    (next: WarRoomAct) => {
      setAct(next);
      void setUrlState({ act: String(next) }, { replace: true });
    },
    [setUrlState],
  );

  const handleStagePlan = useCallback(async () => {
    if (!outcome) return;
    setStagedMessage('');
    const suffix = String(Date.now()).slice(-5);
    const targetProject = tunNov?.project_code || 'PRJ-TUN-01';
    const targetContract = highRiskContract?.contract_no || 'CON-SUB-2026-088';
    try {
      const res = await action.stagePlan({
        planName: `西秦岭一标止损组合拳（挽回 ${fmtWan(outcome.totalRecoveryAmt)} 万）`,
        scenario: 'action_plan',
        caseId: caseId || undefined,
        shadowOnly: shadowMode || undefined,
        actions: [
          {
            objectName: 'InfraGovernanceTicket',
            actionName: 'create_infra_governance_ticket',
            purpose: '分包超计量核减与补签背靠背条款',
            riskLevel: 'HIGH',
            input: {
              ticket_id: `TKT-WR-SUB-${suffix}`,
              project_code: targetProject,
              contract_no: targetContract,
              period_date: '20261130',
              ticket_type: 'CONTRACT_COST_RECTIFY',
              root_cause_code: 'E1_CONTRACT_RISK_COST_COUPLED',
              proposal_summary: `依据指挥中心 ${activePreset.toUpperCase()} 推演：核减超计量 ${outcome.subcontractSavedAmt} 万，并补签背靠背与主材调价封顶补充协议。`,
              expected_recovery_amt: outcome.subcontractSavedAmt,
              owner_role: 'COMMERCIAL_DIRECTOR',
              status: 'PROPOSED',
            },
          },
          {
            objectName: 'InfraGovernanceTicket',
            actionName: 'create_infra_governance_ticket',
            purpose: '断层地质变更四方签证确权',
            riskLevel: 'MEDIUM',
            input: {
              ticket_id: `TKT-WR-CLM-${suffix}`,
              project_code: targetProject,
              contract_no: 'CON-MAIN-2026-001',
              period_date: '20261130',
              ticket_type: 'CLAIM_CERTIFICATION',
              root_cause_code: 'E2_UNAPPROVED_CLAIM_WIP_SPIKE',
              proposal_summary: `按 ${levers.claimCertPct}% 目标转化 ${outcome.claimCertifiedAmt} 万元 WIP 为正式验工计量。`,
              expected_recovery_amt: outcome.claimCertifiedAmt,
              owner_role: 'CHIEF_ENGINEER',
              status: 'PROPOSED',
            },
          },
          {
            objectName: 'InfraGovernanceTicket',
            actionName: 'create_infra_governance_ticket',
            purpose: '90天+ 业主逾期应收定向清收',
            riskLevel: 'MEDIUM',
            input: {
              ticket_id: `TKT-WR-AR-${suffix}`,
              project_code: targetProject,
              contract_no: 'CON-MAIN-2026-001',
              period_date: '20261130',
              ticket_type: 'AR_COLLECTION',
              root_cause_code: 'E3_OWNER_AR_OVERDUE',
              proposal_summary: `目标按 ${levers.arCollectPct}% 加速回笼 ${outcome.arCollectedAmt} 万元，压降两金至 ${outcome.twoFundsRatioPct}%。`,
              expected_recovery_amt: outcome.arCollectedAmt,
              owner_role: 'CFO_TREASURY',
              status: 'PROPOSED',
            },
          },
        ],
      });
      if (res.cancelled) {
        setStagedMessage('已取消提交（可调整杠杆后再次预演）。');
      } else {
        setStagedMessage(
          `✓ 已成功预演并提交 3 张止损治理工单（stageId=${res.stageId || 'OK'}），已推送审批收件箱。`,
        );
      }
    } catch (err) {
      setStagedMessage(`预演提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, activePreset, caseId, highRiskContract?.contract_no, levers.arCollectPct, levers.claimCertPct, outcome, shadowMode, tunNov?.project_code]);

  // AI Director Auto-Choreography Loop
  useEffect(() => {
    clearDirectorTimers();
    if (!playing) return;
    const cues: Array<{ delay: number; fn: () => void }> = [
      { delay: 0, fn: () => { handleSetAct(1); setZoomedProject(null); setCaption('ACT 01 · 全国三大工程标段实时态势'); } },
      { delay: 5500, fn: () => { setZoomedProject('PRJ-TUN-01'); setCaption('SEMANTIC ZOOM · 钻入西秦岭一标与高危分包段'); } },
      { delay: 12000, fn: () => { handleSetAct(2); setTimelineStep(0); setXrayOpen(false); setCaption('ACT 02 · 2.5D 四层本体玻璃栈'); } },
      { delay: 15500, fn: () => { setTimelineStep(1); setCaption('ACT 02 · 因果波纹传播 · 变更索赔挂账'); } },
      { delay: 19000, fn: () => { setTimelineStep(3); setXrayOpen(true); setCaption('ACT 02 · 合同穿透 · 直指高危分包合同'); } },
      { delay: 26500, fn: () => { handleSetAct(3); setLevers({ subcontractCutPct: 0, claimCertPct: 0, arCollectPct: 0 }); setActivePreset('custom'); setCurtainPct(78); setCaption('ACT 03 · 决策可行域等高线 · 现实宇宙失血区'); } },
      { delay: 29500, fn: () => { setLevers(PLAN_PRESETS[1]!.levers); setActivePreset('plan_b'); setCurtainPct(32); setCaption('ACT 03 · 应用 Plan B 组合拳 · 拉开平行宇宙卷帘'); } },
      { delay: 34500, fn: () => { setCurtainPct(50); setCaption('ACT 03 · 现实 vs 平行宇宙对比'); } },
      { delay: 39500, fn: () => { handleSetAct(4); setCaption('ACT 04 · 倒带回签约前夜 · 源头阻断高危合同'); } },
      { delay: 46500, fn: () => { setPlaying(false); setCaption('自动导演演示已完成 · 可自由交互或按 1-4 重放'); } },
    ];
    directorTimersRef.current = cues.map((cue) => window.setTimeout(cue.fn, cue.delay));
    return clearDirectorTimers;
  }, [playing, clearDirectorTimers, handleSetAct]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        setPlaying(false);
        handleSetAct(Number(e.key) as WarRoomAct);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'h') {
        setDockHidden((h) => !h);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSetAct]);

  useEffect(() => {
    window.__INFRA_DIRECTOR__ = {
      goToAct: (next) => { setPlaying(false); handleSetAct(next); },
      setZoomedProject: (code) => { setZoomedProject(code); void setUrlState({ projectCode: code }, { replace: true }); },
      setTimelineStep: (step) => setTimelineStep(step),
      setXrayOpen: (open) => setXrayOpen(open),
      setLevers: (partial) => { setActivePreset('custom'); setLevers((prev) => ({ ...prev, ...partial })); },
      setCurtain: (pct) => setCurtainPct(Math.max(0, Math.min(100, pct))),
      setPlaying: (p) => setPlaying(p),
      setClean: (c) => setDockHidden(c),
      triggerStagePlan: () => { void handleStagePlan(); },
    };
    return () => {
      delete window.__INFRA_DIRECTOR__;
    };
  }, [handleSetAct, handleStagePlan, setUrlState]);

  const guardrailBadge =
    scorecardGuard.verdict?.grade || rootCauseGuard.verdict?.grade || '—';

  return (
    <div className={`warroom-shell ${dockHidden ? 'clean-mode' : ''}`}>
      <header className="warroom-topbar">
        <div className="brand-group">
          <div className="brand-logo">LB</div>
          <div>
            <div className="brand-title">
              工程经济止损指挥中心
              <span className="brand-tag">#50 WAR ROOM</span>
            </div>
            <div className="brand-sub">
              {transportMode === 'bridge' || transportMode === 'http'
                ? `实时本体连接 · ${context?.workspaceId || 'ws_infra_project_econ'}`
                : '本地开发预览模式'}
              {shadowMode ? ' · 🛡 Shadow 影子模式' : ''}
            </div>
          </div>
        </div>

        <div className="topbar-kpi-strip">
          <div className="tb-kpi">
            <span>西秦岭毛利</span>
            <strong className="val-crimson">{marginDisplay}</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>集团毛利侵蚀</span>
            <strong className="val-crimson">{fmtWan(totalErosionNov)} 万</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>在管两金总额</span>
            <strong className="val-amber">{fmtWan(totalTwoFundsNov)} 万</strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>FEEL 裁决</span>
            <strong className="badge-critical">{guardrailBadge}</strong>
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

      <main className="warroom-stage">
        {act === 1 && (
          <CorridorSandtable
            projects={projects}
            periodsNov={periodsNov}
            periodsOct={periodsOct}
            zoomedProject={zoomedProject}
            onZoomProject={(code) => {
              setZoomedProject(code);
              void setUrlState({ projectCode: code }, { replace: true });
            }}
            onNextAct={() => {
              setPlaying(false);
              handleSetAct(2);
            }}
          />
        )}

        {act === 2 && (
          <div className="act-grid act2-grid">
            <OntologyGlassStack
              counts={{
                contracts: contracts.length,
                costVariances: variances.length,
                changeClaims: claims.length,
                periods: periods.length,
                tickets: tickets.length,
                ganttProjects: ganttCount || projects.length,
                decisionModels: 2,
              }}
              activeStep={timelineStep}
              highRiskContractNo={highRiskContract?.contract_no}
              subOverrunAmt={subOverrun}
              marginGapPp={tunNov ? Number(tunNov.margin_gap_pp ?? 0) : undefined}
            />
            <CausalRippleTimeline
              tunNov={tunNov}
              variances={variances}
              contracts={contracts}
              claims={claims}
              timelineEvents={timelineEvents}
              mediaAssets={mediaAssets}
              mediaLoading={mediaLoading}
              onOpenMediaPreview={(assetId) => {
                void transport.media?.openPreview(assetId);
              }}
              timelineStep={timelineStep}
              onTimelineStep={setTimelineStep}
              xrayOpen={xrayOpen}
              onToggleXray={setXrayOpen}
              onNextAct={() => {
                setPlaying(false);
                handleSetAct(3);
              }}
            />
          </div>
        )}

        {act === 3 && (
          !tunNov || !outcome ? (
            <div className="glass-card" style={{ padding: 32, textAlign: 'center' }}>
              {batch.loading ? '正在通过 SDK Batch 加载工程经济底表…' : '暂无可用期间核算数据（InfraEconPeriod）'}
            </div>
          ) : (
            <div className="act-grid act3-grid">
              <FeasibilityContourMap
                periodsNov={periodsNov}
                levers={levers}
                outcome={outcome}
                activePreset={activePreset}
                onChangeLevers={(next, preset) => {
                  setLevers(next);
                  setActivePreset(preset);
                }}
              />
              <ParallelUniverseCurtain
                base={tunNov}
                outcome={outcome}
                curtainPct={curtainPct}
                onCurtainChange={setCurtainPct}
                submitting={action.submitting}
                stagedMessage={stagedMessage}
                onStagePlan={() => void handleStagePlan()}
                onNextAct={() => {
                  setPlaying(false);
                  handleSetAct(4);
                }}
              />
            </div>
          )
        )}

        {act === 4 && (
          <RewindContractBridge
            onBackToStart={() => {
              setPlaying(false);
              setZoomedProject(null);
              handleSetAct(1);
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
          handleSetAct(next);
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleHide={() => setDockHidden(true)}
      />

      <SdkGovernanceBar
        theme="dark"
        primaryObject="InfraEconPeriod"
        reasoningTarget="InfraEconPeriod.infra_margin_erosion_amt"
        reasoningScenario="infra_econ_closed_loop"
        enableWorkflow
        mediaTarget={{
          objectName: 'InfraContract',
          primaryKey: highRiskContract?.contract_no || 'CON-SUB-2026-088',
          propertyApiName: 'contract_pdf_docs',
          label: '合同原件',
        }}
        primaryAction={{
          objectName: 'InfraGovernanceTicket',
          actionName: 'create_infra_governance_ticket',
          sampleInput: {
            ticket_id: 'DRY-INFRA-CHECK',
            project_code: tunNov?.project_code || 'PRJ-TUN-01',
            contract_no: highRiskContract?.contract_no || 'CON-SUB-2026-088',
          },
        }}
        selection={{
          objectName: 'InfraProject',
          primaryKey: zoomedProject || tunNov?.project_code || 'PRJ-TUN-01',
        }}
        dataAsOf={batch.dataAsOf}
        simulationBadge="前端敏感度计算 · 底表全部来自 SDK + 后端 DMN/因果引擎校验"
        extraBadge={`Gantt ${ganttCount} 项目 · Timeline ${timelineEvents.length} 事件 · 区域分面 ${projectFacets.bucketsOf('region_code').length}`}
        presetValue={{ act, levers, activePreset, curtainPct }}
        onLoadPreset={(v) => {
          if (typeof v.act === 'number' && v.act >= 1 && v.act <= 4) handleSetAct(v.act as WarRoomAct);
          if (v.levers && typeof v.levers === 'object') setLevers(v.levers as RecoveryLevers);
          if (typeof v.curtainPct === 'number') setCurtainPct(v.curtainPct);
        }}
      />
    </div>
  );
}
