import { useMemo } from 'react';
import {
  STOP_BLEED_PRESETS,
  fmtSignedWan,
  fmtWan,
  type BaselineAggregate,
  type PresetKey,
  type StopBleedLevers,
  type StopBleedOutcome,
} from '../types';

export interface CausalSimSummary {
  loading: boolean;
  ran: boolean;
  targetBefore?: number;
  targetAfter?: number;
  targetChange?: number;
  gmvSideEffect?: number;
  errorMsg?: string;
}

interface ProfitTuningConsoleProps {
  base: BaselineAggregate;
  levers: StopBleedLevers;
  activePreset: PresetKey;
  outcome: StopBleedOutcome;
  causalSummary: CausalSimSummary;
  submitting: boolean;
  stagedMessage: string;
  onChangeLevers: (levers: StopBleedLevers, preset: PresetKey) => void;
  onStagePlan: () => void;
  onNextAct: () => void;
}

export function ProfitTuningConsole({
  base,
  levers,
  activePreset,
  outcome,
  causalSummary,
  submitting,
  stagedMessage,
  onChangeLevers,
  onStagePlan,
  onNextAct,
}: ProfitTuningConsoleProps) {
  // Build SVG Waterfall Bars (in 万元)
  const waterfallSteps = useMemo(() => {
    const start = base.netProfit / 10000;
    const d1 = outcome.batchReturnSaved / 10000;
    const d2 = outcome.refundOnlySaved / 10000;
    const d3 = outcome.adSpendSaved / 10000;
    const d4 = outcome.kolFeeSaved / 10000;
    const d5 = -outcome.trafficLossCost / 10000;
    const end = outcome.afterNetProfit / 10000;

    let acc = start;
    const step = (label: string, delta: number, kind: 'start' | 'pos' | 'neg' | 'end') => {
      if (kind === 'start') {
        return { label, from: 0, to: start, value: start, kind };
      }
      if (kind === 'end') {
        return { label, from: 0, to: end, value: end, kind };
      }
      const from = acc;
      acc += delta;
      return { label, from, to: acc, value: delta, kind };
    };

    return [
      step('现实净利', start, 'start'),
      step('偏码止血', d1, 'pos'),
      step('阻断仅退', d2, 'pos'),
      step('砍低效投流', d3, 'pos'),
      step('达人改纯佣', d4, 'pos'),
      step('流量损耗', d5, 'neg'),
      step('目标净利', end, 'end'),
    ];
  }, [base.netProfit, outcome]);

  const yDomain = useMemo(() => {
    let minV = -16;
    let maxV = 34;
    for (const s of waterfallSteps) {
      minV = Math.min(minV, s.from - 3, s.to - 3);
      maxV = Math.max(maxV, s.from + 4, s.to + 4);
    }
    return { minV, maxV };
  }, [waterfallSteps]);

  const toY = (val: number) => {
    const { minV, maxV } = yDomain;
    const ratio = (val - minV) / Math.max(1, maxV - minV);
    return 244 - ratio * 204;
  };
  const zeroY = toY(0);

  return (
    <div className="act-grid act3-grid">
      {/* Left: 3-Lever Mixing Board + Strategy Presets + Causal Engine Live Telemetry */}
      <section className="glass-card console-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 03 · MULTI-LEVER PROFIT STOP-BLEED CONSOLE</span>
            <h2>利润止血调音台 · 反事实多杠杆求解</h2>
          </div>
          <span className={`guardrail-pill ${outcome.allGuardrailsPassed ? 'is-pass' : 'is-fail'}`}>
            {outcome.allGuardrailsPassed ? 'DMN 护栏全绿' : 'DMN 红线告警'}
          </span>
        </div>

        {/* Strategy Presets */}
        <div className="preset-grid">
          {STOP_BLEED_PRESETS.map((p) => {
            const active = activePreset === p.id;
            const isDanger = p.id === 'plan_a';
            const isRec = p.id === 'plan_b';
            return (
              <button
                key={p.id}
                className={`preset-btn ${active ? 'is-active' : ''} ${isDanger ? 'is-danger-preset' : ''} ${isRec ? 'is-rec-preset' : ''}`}
                onClick={() => onChangeLevers({ ...p.levers }, p.id)}
              >
                <div className="preset-top">
                  <span className="preset-code">{p.code}</span>
                  <strong>{p.name}</strong>
                </div>
                <p>{p.tagline}</p>
              </button>
            );
          })}
        </div>

        {/* 3 Tactile Sliders */}
        <div className="fader-stack">
          <div className="fader-row">
            <div className="fader-meta">
              <div>
                <strong>1. 偏码批次下架隔离（BATCH-202611-B / FAC02）</strong>
                <span>切换苏南精工一厂 + 顺丰加厚箱，直击 54.3%–70% 退货与仅退款</span>
              </div>
              <strong className="fader-val val-emerald">{levers.batchIsolatePct}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={2}
              value={levers.batchIsolatePct}
              className="fader-slider slider-emerald"
              aria-label="偏码批次隔离下架比例"
              onChange={(e) =>
                onChangeLevers({ ...levers, batchIsolatePct: Number(e.target.value) }, 'custom')
              }
            />
          </div>

          <div className="fader-row">
            <div className="fader-meta">
              <div>
                <strong>2. 低效千川投流计划精准控投（&gt;55% 将触发流量断崖）</strong>
                <span>优先关停 SKU-COAT-901 / SKU-A01 负 ROI 计划，保留自然与高毛利投流</span>
              </div>
              <strong className={`fader-val ${levers.adCutPct > 55 ? 'val-crimson' : 'val-amber'}`}>
                -{levers.adCutPct}%
              </strong>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={2}
              value={levers.adCutPct}
              className={`fader-slider ${levers.adCutPct > 55 ? 'slider-crimson' : 'slider-amber'}`}
              aria-label="低效千川计划砍投比例"
              onChange={(e) =>
                onChangeLevers({ ...levers, adCutPct: Number(e.target.value) }, 'custom')
              }
            />
          </div>

          <div className="fader-row">
            <div className="fader-meta">
              <div>
                <strong>3. 高坑位费达人专场改纯佣（KOL-LIVE-1108 / CAMP-1101）</strong>
                <span>取消 ¥4.6万 / ¥4.5万 固定坑位费，改为核销净成交纯佣结算</span>
              </div>
              <strong className="fader-val val-violet">{levers.kolFeeToCommPct}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={levers.kolFeeToCommPct}
              className="fader-slider slider-violet"
              aria-label="达人高坑位费转纯佣比例"
              onChange={(e) =>
                onChangeLevers({ ...levers, kolFeeToCommPct: Number(e.target.value) }, 'custom')
              }
            />
          </div>
        </div>

        {/* Real Backend Causal Simulation Engine Live Telemetry */}
        <div className="causal-engine-box">
          <div className="ce-head">
            <span className="ce-dot" />
            <strong>后端因果仿真引擎实时校验（mkt_ec_closed_loop）</strong>
            <span className="mono-dim">
              {causalSummary.loading
                ? '推演计算中...'
                : causalSummary.ran
                  ? '✓ Bridge 实测已同步'
                  : '等待参数变更'}
            </span>
          </div>
          <div className="ce-metrics">
            <div>
              <span>目标净亏基线</span>
              <strong>
                {causalSummary.targetBefore !== undefined
                  ? `¥${fmtWan(causalSummary.targetBefore)}万`
                  : `¥${fmtWan(base.fakeBestsellerLoss)}万`}
              </strong>
            </div>
            <div>
              <span>因果推演压降</span>
              <strong className="val-emerald">
                {causalSummary.targetChange !== undefined
                  ? `${fmtSignedWan(causalSummary.targetChange)}`
                  : fmtSignedWan(-Math.max(0, outcome.totalProfitDelta))}
              </strong>
            </div>
            <div>
              <span>GMV 副作用提示</span>
              <strong className={outcome.gmvCliffBreached ? 'val-crimson' : 'val-gold'}>
                {causalSummary.gmvSideEffect !== undefined
                  ? `${fmtSignedWan(causalSummary.gmvSideEffect)}`
                  : `-${outcome.gmvDropPct}%`}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Right: Before/After Profit Waterfall + 3 Real DMN Guardrails + Stage CTA */}
      <section className="glass-card waterfall-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">BEFORE / AFTER PROFIT WATERFALL &amp; DMN GUARDRAILS</span>
            <h2>双宇宙净利瀑布桥 · 挽回 {fmtSignedWan(outcome.totalProfitDelta)}</h2>
          </div>
          <div className="universe-delta-chip">
            <span className="val-crimson">{fmtSignedWan(base.netProfit)}</span>
            <span className="arrow-sep">→</span>
            <strong className={outcome.afterNetProfit >= 0 ? 'val-emerald' : 'val-crimson'}>
              {fmtSignedWan(outcome.afterNetProfit)}
            </strong>
          </div>
        </div>

        {/* SVG Waterfall Chart */}
        <div className="waterfall-svg-wrap">
          <svg viewBox="0 0 640 278" className="waterfall-svg" role="img" aria-label="双宇宙净利止血瀑布图">
            {/* Horizontal gridlines */}
            {[-10, 0, 10, 20, 30].map((v) => {
              const y = toY(v);
              if (y < 24 || y > 250) return null;
              return (
                <g key={v}>
                  <line
                    x1="46"
                    y1={y}
                    x2="622"
                    y2={y}
                    stroke={v === 0 ? 'rgba(244,63,94,0.6)' : 'rgba(148,163,184,0.12)'}
                    strokeWidth={v === 0 ? 1.5 : 1}
                    strokeDasharray={v === 0 ? '5 4' : undefined}
                  />
                  <text
                    x="40"
                    y={y + 4}
                    textAnchor="end"
                    fill={v === 0 ? '#fda4af' : '#94a3b8'}
                    fontSize="10"
                    fontWeight={v === 0 ? '700' : '500'}
                  >
                    {v > 0 ? `+${v}万` : `${v}万`}
                  </text>
                </g>
              );
            })}

            {/* Bars + connectors */}
            {waterfallSteps.map((s, i) => {
              const bw = 58;
              const gap = 22;
              const x = 62 + i * (bw + gap);
              const y1 = toY(s.from);
              const y2 = toY(s.to);
              const topY = Math.min(y1, y2);
              const h = Math.max(4, Math.abs(y2 - y1));

              let fill = '#10b981';
              if (s.kind === 'start') fill = s.value < 0 ? '#f43f5e' : '#10b981';
              else if (s.kind === 'neg') fill = '#f97316';
              else if (s.kind === 'end') fill = s.value >= 0 ? '#34d399' : '#ff2a55';

              const labelVal =
                s.kind === 'start' || s.kind === 'end'
                  ? `${s.value >= 0 ? '+' : ''}${s.value.toFixed(1)}万`
                  : `${s.value >= 0 ? '+' : ''}${s.value.toFixed(1)}万`;

              const next = waterfallSteps[i + 1];
              const connY = toY(s.to);

              return (
                <g key={s.label}>
                  {next && s.kind !== 'end' && (
                    <line
                      x1={x + bw}
                      y1={connY}
                      x2={x + bw + gap}
                      y2={connY}
                      stroke="rgba(148,163,184,0.32)"
                      strokeDasharray="3 3"
                    />
                  )}
                  <rect
                    x={x}
                    y={topY}
                    width={bw}
                    height={h}
                    rx="6"
                    fill={fill}
                    opacity={s.kind === 'start' || s.kind === 'end' ? 0.95 : 0.82}
                  />
                  <text
                    x={x + bw / 2}
                    y={s.value >= 0 || s.to >= s.from ? topY - 7 : topY + h + 13}
                    textAnchor="middle"
                    fill={
                      s.kind === 'end'
                        ? s.value >= 0
                          ? '#6ee7b7'
                          : '#fda4af'
                        : s.value < 0
                          ? '#fdba74'
                          : '#e2e8f0'
                    }
                    fontSize="11"
                    fontWeight="800"
                  >
                    {labelVal}
                  </text>
                  <text
                    x={x + bw / 2}
                    y="266"
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {s.label}
                  </text>
                </g>
              );
            })}

            {/* Zero baseline tag */}
            <text x="52" y={zeroY - 6} textAnchor="start" fill="#fda4af" fontSize="9.5" fontWeight="700">
              0% 盈亏平衡线
            </text>
          </svg>
        </div>

        {/* 3 Real-Time DMN Guardrail Cards */}
        <div className="guardrail-matrix">
          <div className={`gr-card ${outcome.gmvCliffBreached ? 'gr-breach' : 'gr-pass'}`}>
            <div className="gr-top">
              <span>店铺流量断崖红线</span>
              <strong>{outcome.gmvCliffBreached ? 'BREACHED' : 'PASS'}</strong>
            </div>
            <div className="gr-val">
              GMV 变化 <b>-{outcome.gmvDropPct}%</b>（红线 ≤ 25%）
            </div>
          </div>

          <div className={`gr-card ${outcome.returnRedlineBreached ? 'gr-breach' : 'gr-pass'}`}>
            <div className="gr-top">
              <span>综合退货率护栏</span>
              <strong>{outcome.returnRedlineBreached ? 'BREACHED' : 'PASS'}</strong>
            </div>
            <div className="gr-val">
              退货率 <b>{outcome.afterReturnRatePct}%</b>（红线 ≤ 25%）
            </div>
          </div>

          <div className={`gr-card ${outcome.kolRoiBreached ? 'gr-breach' : 'gr-pass'}`}>
            <div className="gr-top">
              <span>达人结算 ROI 底线</span>
              <strong>{outcome.kolRoiBreached ? 'WARN' : 'PASS'}</strong>
            </div>
            <div className="gr-val">
              真实 ROI <b>{outcome.afterKolRoi}</b>（目标 ≥ 2.0）
            </div>
          </div>
        </div>

        <div className={`guardrail-verdict-bar ${outcome.allGuardrailsPassed ? 'is-pass' : 'is-fail'}`}>
          <span>{outcome.guardrailHeadline}</span>
        </div>

        {/* Stage Action Plan Controls */}
        <div className="stage-cta-row">
          <button
            className="btn-stage-plan"
            disabled={submitting}
            onClick={onStagePlan}
          >
            {submitting
              ? '正在生成 Dry-Run 预演...'
              : `暂存止血组合动作（3张工单 · 挽回 ${fmtSignedWan(outcome.totalProfitDelta)}）`}
          </button>
          <button className="btn-ghost-emerald" onClick={onNextAct}>
            查看回流验真 →
          </button>
        </div>

        {stagedMessage && <div className="staged-toast">{stagedMessage}</div>}
      </section>
    </div>
  );
}
