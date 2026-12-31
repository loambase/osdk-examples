import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatMaskedValue,
  useDecisionGuard,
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
import { MarginBleedSankey } from './components/MarginBleedSankey';
import { SkuGravityRadar } from './components/SkuGravityRadar';
import { CausalAnatomyPanel } from './components/CausalAnatomyPanel';
import { ProfitTuningConsole, type CausalSimSummary } from './components/ProfitTuningConsole';
import { ExecutionLoopPanel } from './components/ExecutionLoopPanel';
import { DirectorController } from './components/DirectorController';
import {
  STOP_BLEED_PRESETS,
  computeBaselineAggregate,
  computeStopBleedOutcome,
  fmtSignedWan,
  fmtWan,
  type BleedStreamKey,
  type MktEcActionTicketRow,
  type MktEcAdSpendRow,
  type MktEcKolCampaignRow,
  type MktEcProductionBatchRow,
  type MktEcProfitPeriodRow,
  type MktEcRefundRow,
  type MktEcReturnPeriodRow,
  type PresetKey,
  type StopBleedLevers,
  type WarRoomAct,
} from './types';

declare global {
  interface Window {
    __EC_DIRECTOR__?: {
      goToAct: (act: WarRoomAct) => void;
      selectStream: (stream: BleedStreamKey | null) => void;
      selectSku: (skuId: string) => void;
      setAnatomyStep: (step: number) => void;
      setLevers: (levers: Partial<StopBleedLevers>) => void;
      applyPreset: (preset: 'baseline' | 'plan_a' | 'plan_b') => void;
      setPlaying: (playing: boolean) => void;
      setClean: (clean: boolean) => void;
      triggerStagePlan: () => void;
    };
  }
}

interface CausalSimRawResponse {
  deltas?: Array<{
    var?: string;
    before?: number;
    after?: number;
    change?: number;
  }>;
}

export function App() {
  const { context, transportMode } = useHostContext();
  const { getParam, setUrlState } = useUrlState();
  const { launchParams, caseId, shadowMode } = useLaunchParams<{
    act?: number | string;
    director?: string;
    clean?: string | boolean;
    skuId?: string;
  }>();
  const { error: globalError, clearError } = useLoambaseLastError();

  // Phase 1: Single batched query across all 7 ecommerce warroom objects
  const batchQueries = useMemo(
    () => ({
      profits: { objectName: 'MktEcProfitPeriod', options: { pageSize: 50 } },
      returns: { objectName: 'MktEcReturnPeriod', options: { pageSize: 50 } },
      batches: { objectName: 'MktEcProductionBatch', options: { pageSize: 50 } },
      refunds: { objectName: 'MktEcRefund', options: { pageSize: 50 } },
      adSpends: { objectName: 'MktEcAdSpend', options: { pageSize: 50 } },
      kols: { objectName: 'MktEcKolCampaign', options: { pageSize: 50 } },
      tickets: { objectName: 'MktEcActionTicket', options: { pageSize: 50 } },
    }),
    [],
  );
  const batch = useOntologyQueryBatch(batchQueries);
  const profitsQ = { records: batch.recordsOf<MktEcProfitPeriodRow>('profits'), maskedProperties: batch.maskedOf('profits') };
  const returnsQ = { records: batch.recordsOf<MktEcReturnPeriodRow>('returns') };
  const batchesQ = { records: batch.recordsOf<MktEcProductionBatchRow>('batches') };
  const refundsQ = { records: batch.recordsOf<MktEcRefundRow>('refunds') };
  const adSpendsQ = { records: batch.recordsOf<MktEcAdSpendRow>('adSpends') };
  const kolsQ = { records: batch.recordsOf<MktEcKolCampaignRow>('kols') };
  const ticketsQ = { records: batch.recordsOf<MktEcActionTicketRow>('tickets') };

  const profitRankAgg = useOntologyAggregate('MktEcProfitPeriod', {
    where: { period_date: '20261130' },
    groupBy: ['sku_id'],
    metrics: [
      { propertyApiName: 'net_loss_amount', op: 'SUM', alias: 'loss_sum', windowType: 'RANK', windowAlias: 'loss_rank' },
      { propertyApiName: 'gross_gmv', op: 'SUM', alias: 'gmv_sum', windowType: 'SHARE_OF_TOTAL', windowAlias: 'gmv_share' },
    ],
  });
  const profitFacets = useOntologyFacets('MktEcProfitPeriod', {
    facets: [
      { propertyApiName: 'period_date', excludeSelfFilter: true },
      { propertyApiName: 'is_fake_bestseller' },
    ],
  });

  // Live Metric query via Metric Engine
  const netLossMetric = useOntologyMetric('MktEcProfitPeriod', 'mkt_ec_net_loss_amount');

  // 3 Real OMG FEEL Decision Model Guardrails
  const netProfitGuard = useDecisionGuard('mkt_ec_net_profit_diagnosis', {
    objectId: 'SKU-COAT-901-20261130',
    parameters: { as_of: '2026-11-30' },
  });
  const returnRootGuard = useDecisionGuard('mkt_ec_return_root_diagnosis', {
    objectId: 'RET-901-B-20261130',
    parameters: { as_of: '2026-11-30' },
  });
  const kolRoiGuard = useDecisionGuard('mkt_ec_kol_roi_scorecard', {
    objectId: 'KOL-LIVE-1108',
    parameters: { as_of: '2026-11-30' },
  });

  // Real Backend Causal Simulation Engine
  const causalSim = useSimulation<CausalSimRawResponse>({
    mode: 'causal',
    scenario: 'mkt_ec_closed_loop',
    target: 'MktEcProfitPeriod.mkt_ec_net_loss_amount',
  });

  // Real Action Stage/Run with automatic cache invalidation
  const action = useOntologyAction({
    invalidateObjects: ['MktEcActionTicket', 'MktEcProfitPeriod'],
  });

  // Choreography & War Room State
  const initialAct = (() => {
    const raw = Number(launchParams.act ?? getParam('act') ?? 1);
    return (raw >= 1 && raw <= 4 ? raw : 1) as WarRoomAct;
  })();

  const [act, setAct] = useState<WarRoomAct>(initialAct);
  const [selectedStream, setSelectedStream] = useState<BleedStreamKey | null>(null);
  const [selectedSkuId, setSelectedSkuId] = useState<string>(
    String(launchParams.skuId ?? getParam('skuId') ?? 'SKU-COAT-901'),
  );
  const [anatomyStep, setAnatomyStep] = useState<number>(0);
  const [levers, setLevers] = useState<StopBleedLevers>(STOP_BLEED_PRESETS[2]!.levers);
  const [activePreset, setActivePreset] = useState<PresetKey>('plan_b');
  const [playing, setPlaying] = useState<boolean>(
    () => (launchParams.director ?? getParam('director')) === 'auto',
  );
  const [dockHidden, setDockHidden] = useState<boolean>(
    () =>
      String(launchParams.clean ?? getParam('clean') ?? '') === '1' ||
      getParam('clean') === 'true',
  );
  const [caption, setCaption] = useState<string>(
    'ACT 01 · 动态失血桑基河流与 SKU 引力雷达 · 点击失血支流穿透根因',
  );
  const [stagedMessage, setStagedMessage] = useState<string>('');
  const directorTimersRef = useRef<number[]>([]);
  const simDebounceRef = useRef<number | null>(null);

  const clearDirectorTimers = useCallback(() => {
    for (const id of directorTimersRef.current) window.clearTimeout(id);
    directorTimersRef.current = [];
  }, []);

  const novProfits = useMemo(
    () => profitsQ.records.filter((r) => r.period_date === '20261130'),
    [profitsQ.records],
  );
  const octProfits = useMemo(
    () => profitsQ.records.filter((r) => r.period_date === '20261031'),
    [profitsQ.records],
  );

  const base = useMemo(
    () => computeBaselineAggregate(profitsQ.records, returnsQ.records, kolsQ.records),
    [profitsQ.records, returnsQ.records, kolsQ.records],
  );

  const outcome = useMemo(() => computeStopBleedOutcome(base, levers), [base, levers]);

  // Run real backend causal simulation whenever Act 3 levers change (debounced)
  useEffect(() => {
    if (act !== 3 && act !== 4) return;
    if (transportMode === 'fixture') return;
    if (simDebounceRef.current) window.clearTimeout(simDebounceRef.current);

    simDebounceRef.current = window.setTimeout(() => {
      const interventions: Array<Record<string, unknown>> = [];
      if (levers.batchIsolatePct > 0) {
        interventions.push({
          var: 'MktEcProductionBatch.mkt_ec_batch_defect_qty',
          mode: 'PERCENT',
          amount: -levers.batchIsolatePct,
        });
      }
      if (levers.adCutPct > 0) {
        interventions.push({
          var: 'MktEcAdSpend.mkt_ec_ad_spend_total',
          mode: 'PERCENT',
          amount: -levers.adCutPct,
        });
      }
      if (interventions.length === 0) {
        interventions.push({
          var: 'MktEcAdSpend.mkt_ec_ad_spend_total',
          mode: 'PERCENT',
          amount: -5,
        });
      }
      void causalSim.run({
        mode: 'causal',
        scenario: 'mkt_ec_closed_loop',
        target: 'MktEcProfitPeriod.mkt_ec_net_loss_amount',
        interventions,
        options: {
          baseline: {
            kind: 'COMPARISON',
            window: { from: '2026-10-31T16:00:00.000Z', to: '2026-11-30T16:00:00.000Z' },
          },
          clampNonNegative: true,
          horizonPeriods: 4,
          periodDays: 15,
        },
      });
    }, 320);

    return () => {
      if (simDebounceRef.current) window.clearTimeout(simDebounceRef.current);
    };
  }, [act, levers.adCutPct, levers.batchIsolatePct, transportMode]);

  const causalSummary = useMemo<CausalSimSummary>(() => {
    const deltas = causalSim.data?.deltas ?? [];
    const targetDelta = deltas.find((d) => d.var === 'MktEcProfitPeriod.mkt_ec_net_loss_amount');
    const gmvDelta = deltas.find((d) => d.var === 'MktEcOrder.mkt_ec_gross_gmv');
    return {
      loading: causalSim.loading,
      ran: Boolean(targetDelta),
      targetBefore: targetDelta?.before,
      targetAfter: targetDelta?.after,
      targetChange: targetDelta?.change,
      gmvSideEffect: gmvDelta?.change,
      errorMsg: causalSim.error?.message,
    };
  }, [causalSim.data, causalSim.error, causalSim.loading]);

  // CLS-safe formatting of hero SKU net profit
  const heroNetDisplay = formatMaskedValue(
    (base.heroSkuProfit ?? { net_profit: base.netProfit }) as unknown as Record<string, unknown>,
    'net_profit',
    profitsQ.maskedProperties,
    { formatter: (v) => fmtSignedWan(Number(v)) },
  );

  // Stage 3 Surgical Action Tickets via Bridge v2 -> CustomAppFrame Guard Modal
  const handleStagePlan = useCallback(async () => {
    setStagedMessage('');
    const suffix = String(Date.now()).slice(-5);
    try {
      const res = await action.stagePlan({
        planName: `星澜优选外科止血组合拳（预计挽回 ${fmtSignedWan(outcome.totalProfitDelta)}）`,
        scenario: 'action_plan',
        caseId: caseId || undefined,
        shadowOnly: shadowMode || undefined,
        impactPreview: {
          kpiDiffs: [
            {
              key: 'net_profit',
              label: '全店真实净利',
              before: base.netProfit,
              after: outcome.afterNetProfit,
              delta: outcome.totalProfitDelta,
              unit: 'CNY',
              polarity: 'HIGHER_IS_BETTER',
            },
            {
              key: 'return_rate',
              label: '综合退货率',
              before: Number(base.blendedReturnRatePct.toFixed(1)),
              after: outcome.afterReturnRatePct,
              delta: Number((outcome.afterReturnRatePct - base.blendedReturnRatePct).toFixed(1)),
              unit: '%',
              polarity: 'LOWER_IS_BETTER',
            },
            {
              key: 'gmv_drop',
              label: '大盘 GMV 影响',
              before: base.grossGmv,
              after: outcome.afterGmv,
              delta: outcome.afterGmv - base.grossGmv,
              unit: 'CNY',
              polarity: 'HIGHER_IS_BETTER',
            },
          ],
        },
        actions: [
          {
            objectName: 'MktEcActionTicket',
            actionName: 'mkt_ec_create_ticket',
            purpose: '隔离下架偏码批次 BATCH-202611-B 并切换顺丰加厚箱',
            riskLevel: 'HIGH',
            input: {
              ticket_id: `TKT-EC-BAT-${suffix}`,
              scenario_code: 'RETURN_RCA',
              ref_key: 'RET-901-B-20261130',
              sku_id: 'SKU-COAT-901',
              period_date: '20261130',
              root_cause_label: '偏码批次BATCH-202611-B与极速快递压损仅退款双杀',
              action_type: 'FREEZE_BATCH_AND_KOL',
              priority: 'P0',
              assignee: '供应链品控负责人',
              target_saved_amount: outcome.batchReturnSaved + outcome.refundOnlySaved,
              remark: `按 ${levers.batchIsolatePct}% 比例下架隔离鸿达二厂偏码批次并切回苏南一厂与顺丰加厚箱`,
            },
          },
          {
            objectName: 'MktEcActionTicket',
            actionName: 'mkt_ec_create_ticket',
            purpose: '精准关停低效千川计划，守住 GMV 跌幅 ≤ 25% 红线',
            riskLevel: 'MEDIUM',
            input: {
              ticket_id: `TKT-EC-AD-${suffix}`,
              scenario_code: 'NET_PROFIT',
              ref_key: 'SKU-COAT-901-20261130',
              sku_id: 'SKU-COAT-901',
              period_date: '20261130',
              root_cause_label: '虚假爆款黑洞·千川按前端GMV盲目超投',
              action_type: 'PAUSE_AD_AND_PRICE_FIX',
              priority: 'P0',
              assignee: '投放与商品总监',
              target_saved_amount: outcome.adSpendSaved,
              remark: `精准削减负ROI计划投流 ${levers.adCutPct}%，预计释放无效投流 ¥${fmtWan(outcome.adSpendSaved)}万`,
            },
          },
          {
            objectName: 'MktEcActionTicket',
            actionName: 'mkt_ec_create_ticket',
            purpose: '头部达人专场 KOL-LIVE-1108 取消固定坑位费改纯佣',
            riskLevel: 'MEDIUM',
            input: {
              ticket_id: `TKT-EC-KOL-${suffix}`,
              scenario_code: 'KOL_ROI',
              ref_key: 'KOL-LIVE-1108',
              sku_id: 'KOL-LIVE-1108',
              period_date: '20261130',
              root_cause_label: '高固定坑位费+61%退货致结算真实ROI仅0.42',
              action_type: 'SWITCH_PURE_COMMISSION',
              priority: 'P0',
              assignee: '媒介采买负责人',
              target_saved_amount: outcome.kolFeeSaved,
              remark: `按 ${levers.kolFeeToCommPct}% 比例推动固定坑位费转核销纯佣，目标真实 ROI 回升至 ${outcome.afterKolRoi}`,
            },
          },
        ],
      });
      if (res.cancelled) {
        setStagedMessage('已取消提交（可继续微调推子后再次预演）。');
      } else {
        setStagedMessage(
          `✓ 已成功预演并暂存 3 张止血治理工单（stageId=${res.stageId || 'OK'}），已推送 /inbox 审批流。`,
        );
      }
    } catch (err) {
      setStagedMessage(`预演提示：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [action, base, caseId, levers, outcome, shadowMode]);

  // Automatic 4-Act Director Loop
  useEffect(() => {
    clearDirectorTimers();
    if (!playing) return;
    const cues: Array<{ delay: number; fn: () => void }> = [
      {
        delay: 0,
        fn: () => {
          setAct(1);
          setSelectedStream(null);
          setSelectedSkuId('SKU-COAT-901');
          setCaption('ACT 01 · 大促 GMV 暴涨 +151%，桑基河流却四处喷红净利倒灌');
        },
      },
      {
        delay: 5000,
        fn: () => {
          setSelectedStream('return');
          setCaption('ACT 01 · 穿透「偏码退货逆流」锁定 BATCH-202611-B 与 SKU-COAT-901');
        },
      },
      {
        delay: 9500,
        fn: () => {
          setAct(2);
          setAnatomyStep(0);
          setCaption('ACT 02 · ACH 竞争假设证伪：排除“大促满减折扣过大”直觉误判');
        },
      },
      {
        delay: 14000,
        fn: () => {
          setAnatomyStep(1);
          setCaption('ACT 02 · 本体 4 跳因果穿透：锁定偏码批次 + 千川盲投 + 达人坑位费三杀');
        },
      },
      {
        delay: 19500,
        fn: () => {
          setAct(3);
          setActivePreset('plan_a');
          setLevers({ ...STOP_BLEED_PRESETS[1]!.levers });
          setCaption('ACT 03 · 演示 Plan A 暴力停投千川 → 触发 DMN「流量断崖红线」告警');
        },
      },
      {
        delay: 25500,
        fn: () => {
          setActivePreset('plan_b');
          setLevers({ ...STOP_BLEED_PRESETS[2]!.levers });
          setCaption('ACT 03 · 切换 Plan B 外科止血 → 净利强势翻正，3 大 DMN 护栏全绿');
        },
      },
      {
        delay: 32500,
        fn: () => {
          setAct(4);
          setCaption('ACT 04 · 受控暂存 3 张止血工单进入 /inbox 审批并挂起 T+7d 回流验真');
        },
      },
      {
        delay: 39000,
        fn: () => {
          setPlaying(false);
          setCaption('自动战情演播完成 · 可自由交互或按 1-4 切换分幕');
        },
      },
    ];
    directorTimersRef.current = cues.map((c) => window.setTimeout(c.fn, c.delay));
    return clearDirectorTimers;
  }, [playing, clearDirectorTimers]);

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
    window.__EC_DIRECTOR__ = {
      goToAct: (next) => {
        setPlaying(false);
        setAct(next);
      },
      selectStream: (stream) => setSelectedStream(stream),
      selectSku: (skuId) => setSelectedSkuId(skuId),
      setAnatomyStep: (step) => setAnatomyStep(step),
      setLevers: (partial) => {
        setActivePreset('custom');
        setLevers((prev) => ({ ...prev, ...partial }));
      },
      applyPreset: (presetKey) => {
        const found = STOP_BLEED_PRESETS.find((p) => p.id === presetKey);
        if (found) {
          setActivePreset(presetKey);
          setLevers({ ...found.levers });
        }
      },
      setPlaying: (p) => setPlaying(p),
      setClean: (c) => setDockHidden(c),
      triggerStagePlan: () => {
        void handleStagePlan();
      },
    };
    return () => {
      delete window.__EC_DIRECTOR__;
    };
  }, [handleStagePlan]);

  const feelVerdictBadge =
    kolRoiGuard.verdict?.grade || netProfitGuard.verdict?.grade || 'CRITICAL';

  return (
    <div className={`warroom-shell ${dockHidden ? 'clean-mode' : ''}`}>
      <header className="warroom-topbar">
        <div className="brand-group">
          <div className="brand-logo">EC</div>
          <div>
            <div className="brand-title">
              星澜优选 · 虚假爆款失血解剖室
              <span className="brand-tag">PROFIT SURGERY</span>
            </div>
            <div className="brand-sub">
              {transportMode === 'bridge' || transportMode === 'http'
                ? `实时本体连接 · ${context?.workspaceId || 'ws_ec_profit_warroom'}`
                : '本地离线预览模式'}
              {shadowMode ? ' · 🛡 Shadow 影子模式' : ''}
            </div>
          </div>
        </div>

        <div className="topbar-kpi-strip">
          <div className="tb-kpi">
            <span>双11 大促总 GMV</span>
            <strong className="val-gold">
              ¥{fmtWan(base.grossGmv)}万 <em className="kpi-delta-up">+{base.gmvGrowthPct.toFixed(0)}%</em>
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>全店真实净利</span>
            <strong className={base.netProfit < 0 ? 'val-crimson' : 'val-emerald'}>
              {fmtSignedWan(base.netProfit)}
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>头号伪爆款净亏</span>
            <strong className="val-crimson">
              {heroNetDisplay}
              {netLossMetric.value ? ` · 累计亏 ¥${fmtWan(netLossMetric.value)}万` : ''}
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>退货 &amp; 仅退款失血</span>
            <strong className="val-amber">
              ¥{fmtWan(base.totalRefund)}万 · 仅退 ¥{fmtWan(base.refundOnlyAmt)}万
            </strong>
          </div>
          <div className="tb-divider" />
          <div className="tb-kpi">
            <span>OMG FEEL 裁决</span>
            <strong className="badge-critical">{feelVerdictBadge} · 三杀失血</strong>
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
          <div className="act-grid act1-grid">
            <MarginBleedSankey
              base={base}
              selectedStream={selectedStream}
              onSelectStream={setSelectedStream}
              batches={batchesQ.records}
              refunds={refundsQ.records}
              adSpends={adSpendsQ.records}
              kols={kolsQ.records}
              returns={returnsQ.records}
              onDrillToAnatomy={() => {
                setPlaying(false);
                setAct(2);
              }}
            />
            <SkuGravityRadar
              novProfits={novProfits}
              octProfits={octProfits}
              selectedSkuId={selectedSkuId}
              onSelectSku={setSelectedSkuId}
              onInspectAnatomy={() => {
                setPlaying(false);
                setAct(2);
              }}
            />
          </div>
        )}

        {act === 2 && (
          <CausalAnatomyPanel
            anatomyStep={anatomyStep}
            onAnatomyStep={setAnatomyStep}
            profits={profitsQ.records}
            returns={returnsQ.records}
            batches={batchesQ.records}
            kols={kolsQ.records}
            adSpends={adSpendsQ.records}
            refunds={refundsQ.records}
            causalDeltas={causalSim.data?.deltas ?? []}
            netProfitVerdict={netProfitGuard.verdict}
            returnVerdict={returnRootGuard.verdict}
            kolVerdict={kolRoiGuard.verdict}
            onNextAct={() => {
              setPlaying(false);
              setAct(3);
            }}
          />
        )}

        {act === 3 && (
          <ProfitTuningConsole
            base={base}
            levers={levers}
            activePreset={activePreset}
            outcome={outcome}
            causalSummary={causalSummary}
            submitting={action.submitting}
            stagedMessage={stagedMessage}
            onChangeLevers={(next, preset) => {
              setLevers(next);
              setActivePreset(preset);
            }}
            onStagePlan={() => void handleStagePlan()}
            onNextAct={() => {
              setPlaying(false);
              setAct(4);
            }}
          />
        )}

        {act === 4 && (
          <ExecutionLoopPanel
            base={base}
            levers={levers}
            outcome={outcome}
            tickets={ticketsQ.records}
            allProfits={profitsQ.records}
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
        primaryObject="MktEcProfitPeriod"
        reasoningTarget="MktEcReturnPeriod.mkt_ec_return_period_amount"
        reasoningScenario="mkt_ec_closed_loop"
        primaryAction={{
          objectName: 'MktEcActionTicket',
          actionName: 'mkt_ec_create_ticket',
          sampleInput: {
            ticket_id: 'DRY-EC-CHECK',
            sku_id: selectedSkuId,
            period_date: '20261130',
          },
        }}
        selection={{
          objectName: 'MktEcSku',
          primaryKey: selectedSkuId,
        }}
        dataAsOf={batch.dataAsOf}
        simulationBadge="前端敏感度计算 · 底表全部来自 SDK + 后端 DMN/因果引擎校验"
        extraBadge={`SKU排名聚合 ${profitRankAgg.records.length} · 周期分面 ${profitFacets.bucketsOf('period_date').length}`}
        presetValue={{ act, selectedSkuId, activePreset, levers }}
        onLoadPreset={(v) => {
          if (typeof v.act === 'number' && v.act >= 1 && v.act <= 4) setAct(v.act as WarRoomAct);
          if (typeof v.selectedSkuId === 'string') setSelectedSkuId(v.selectedSkuId);
          if (v.levers && typeof v.levers === 'object') setLevers(v.levers as StopBleedLevers);
        }}
      />
    </div>
  );
}
