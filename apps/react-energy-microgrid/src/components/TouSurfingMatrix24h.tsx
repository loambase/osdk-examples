import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  DISPATCH_PRESETS,
  REDLINE_KW,
  SOC_MAX_LIMIT,
  SOC_MIN_LIMIT,
  fmtNum,
  fmtWanCny,
  type DispatchParams,
  type DispatchPresetId,
  type MicrogridSimResult,
} from '../types';

interface TouSurfingMatrix24hProps {
  sim: MicrogridSimResult;
  params: DispatchParams;
  activePreset: DispatchPresetId;
  selectedHour: number;
  cloudDrop: boolean;
  dmnVerdict: DecisionVerdictResult | null;
  submitting: boolean;
  stagedMessage: string;
  onSelectPreset: (id: Exclude<DispatchPresetId, 'custom'>) => void;
  onChangeParams: (next: DispatchParams) => void;
  onSelectHour: (hour: number) => void;
  onStagePlan: () => void;
  onNextAct: () => void;
}

const TIER_BG: Record<string, string> = {
  VALLEY: 'rgba(14, 116, 144, 0.16)',
  FLAT: 'rgba(51, 65, 85, 0.16)',
  PEAK: 'rgba(217, 119, 6, 0.16)',
  SPIKE: 'rgba(225, 29, 72, 0.24)',
};

const TIER_STROKE: Record<string, string> = {
  VALLEY: '#22d3ee',
  FLAT: '#94a3b8',
  PEAK: '#f59e0b',
  SPIKE: '#fb7185',
};

export function TouSurfingMatrix24h({
  sim,
  params,
  activePreset,
  selectedHour,
  cloudDrop,
  dmnVerdict,
  submitting,
  stagedMessage,
  onSelectPreset,
  onChangeParams,
  onSelectHour,
  onStagePlan,
  onNextAct,
}: TouSurfingMatrix24hProps) {
  const W = 940;
  const H = 266;
  const padL = 52;
  const padR = 46;
  const padT = 26;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const colW = plotW / 24;

  const maxKw = 5400;
  const yKw = (kw: number) => padT + plotH - (Math.max(0, Math.min(maxKw, kw)) / maxKw) * plotH;
  const ySoc = (soc: number) => padT + plotH - (Math.max(0, Math.min(100, soc)) / 100) * plotH;
  const xHour = (h: number) => padL + h * colW + colW / 2;

  const redlineY = yKw(REDLINE_KW);
  const socMinY = ySoc(SOC_MIN_LIMIT);
  const socMaxY = ySoc(SOC_MAX_LIMIT);

  const soc2Path = sim.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xHour(p.hour).toFixed(1)},${ySoc(p.bess2SocPct).toFixed(1)}`)
    .join(' ');
  const pvPath = sim.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xHour(p.hour).toFixed(1)},${yKw(p.pvActualKw).toFixed(1)}`)
    .join(' ');
  const tariffStepPath = sim.points
    .map((p, idx) => {
      const x0 = padL + p.hour * colW;
      const x1 = x0 + colW;
      const yt = padT + 6 + (1 - p.price / 1.65) * 32;
      return `${idx === 0 ? 'M' : 'L'}${x0.toFixed(1)},${yt.toFixed(1)} L${x1.toFixed(1)},${yt.toFixed(1)}`;
    })
    .join(' ');

  const liveDmnGrade =
    dmnVerdict?.grade ||
    ((dmnVerdict as unknown as { gateTriggered?: { output?: { grade?: string } } })?.gateTriggered?.output?.grade) ||
    sim.guardrailGrade;

  return (
    <section className="tou-matrix-wrap">
      {/* Top 3 Preset Cards + Live DMN Guardrail Lamps */}
      <div className="preset-guard-row">
        <div className="preset-tabs">
          {(['baseline', 'plan_a', 'plan_b'] as const).map((id) => {
            const p = DISPATCH_PRESETS[id];
            const isActive = activePreset === id;
            const toneClass = id === 'plan_b' ? 'is-green' : id === 'plan_a' ? 'is-amber' : 'is-red';
            return (
              <button
                key={id}
                type="button"
                className={`preset-card ${toneClass} ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelectPreset(id)}
              >
                <div className="pc-top">
                  <span className="pc-code">{p.code}</span>
                  <span className="pc-badge">{p.badge}</span>
                </div>
                <div className="pc-name">{p.name}</div>
                <div className="pc-desc">{p.tagline}</div>
              </button>
            );
          })}
        </div>

        <div className={`guardrail-box ${sim.allGuardrailsPassed ? 'is-pass' : 'is-fail'}`}>
          <div className="gb-head">
            <span>OMG FEEL 双物理硬红线护栏</span>
            <strong className={sim.allGuardrailsPassed ? 'badge-low' : 'badge-critical'}>
              {sim.allGuardrailsPassed ? 'LOW · PASS' : `${liveDmnGrade} · 拦截`}
            </strong>
          </div>
          <div className="gb-lamps">
            <div className={`lamp ${sim.demandGuardPassed ? 'ok' : 'bad'}`}>
              <i>{sim.demandGuardPassed ? '✓' : '✕'}</i>
              <div>
                <span>主变需量 ≤ 4,500 kW</span>
                <b>{fmtNum(sim.peakDemandKw)} kW ({sim.redlineMarginKw >= 0 ? `裕度 +${fmtNum(sim.redlineMarginKw)}` : `超容 ${fmtNum(-sim.redlineMarginKw)}`})</b>
              </div>
            </div>
            <div className={`lamp ${sim.socGuardPassed ? 'ok' : 'bad'}`}>
              <i>{sim.socGuardPassed ? '✓' : '✕'}</i>
              <div>
                <span>储能 SoC ∈ [15%, 92%]</span>
                <b>最低 {sim.minBess2SocPct.toFixed(1)}% · 最高 {sim.maxBessSocPct.toFixed(1)}%</b>
              </div>
            </div>
            <div className="lamp ok">
              <i>✓</i>
              <div>
                <span>关键产线日产量零损失</span>
                <b>月度综合降本 {fmtWanCny(sim.monthlySavingCny)}/月</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 24h TOU Surfing Matrix Chart */}
      <div className="panel-card chart-card">
        <div className="panel-head-row">
          <div>
            <span className="panel-kicker">24H TOU TARIFF SURFING MATRIX · 谷 0.32 / 平 0.68 / 峰 1.08 / 尖峰 1.48 元</span>
            <h3>
              24小时分时电价冲浪棋盘（点击任意时段同步 2.5D 沙盘 · {cloudDrop ? '已注入 14:00 云团 -65%' : '晴天模式'}）
            </h3>
          </div>
          <div className="chart-legend">
            <span><i className="dot dot-load" />主变负荷(kW)</span>
            <span><i className="dot dot-bess" />储能充/放块</span>
            <span><i className="dot dot-soc" />BESS-02 SoC(%)</span>
            <span><i className="dot dot-pv" />光伏出力</span>
            <span><i className="dot dot-red" />4,500kW / 15% 红线</span>
          </div>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="tou-svg" role="img" aria-label="24小时分时电价冲浪矩阵">
          {/* Background TOU Tier Bands */}
          {sim.points.map((p) => {
            const x0 = padL + p.hour * colW;
            const isSel = p.hour === selectedHour;
            return (
              <g
                key={p.hour}
                className="tou-hour-col"
                onClick={() => onSelectHour(p.hour)}
              >
                <rect
                  x={x0}
                  y={padT}
                  width={colW}
                  height={plotH}
                  fill={TIER_BG[p.tier]}
                  stroke={isSel ? 'rgba(255,255,255,0.55)' : 'rgba(148,163,184,0.08)'}
                  strokeWidth={isSel ? 1.4 : 0.6}
                />
                {/* Top tier badge */}
                <rect x={x0 + 1} y={padT} width={colW - 2} height={4} fill={TIER_STROKE[p.tier]} opacity={0.85} />
              </g>
            );
          })}

          {/* Horizontal Y gridlines (kW) */}
          {[1000, 2000, 3000, 4000, 5000].map((v) => {
            const y = yKw(v);
            return (
              <g key={v}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth="0.8" />
                <text x={padL - 6} y={y + 3.5} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                  {v}
                </text>
              </g>
            );
          })}

          {/* Right Y axis labels (SoC %) */}
          {[0, 15, 50, 92, 100].map((v) => {
            const y = ySoc(v);
            return (
              <text
                key={v}
                x={W - padR + 6}
                y={y + 3.5}
                textAnchor="start"
                fill={v === 15 ? '#fb7185' : '#67e8f9'}
                fontSize="9.5"
                fontFamily="monospace"
              >
                {v}%
              </text>
            );
          })}

          {/* Tariff step line near top */}
          <path d={tariffStepPath} fill="none" stroke="rgba(253,224,71,0.55)" strokeWidth="1.5" />

          {/* Net Transformer Load Bars + BESS Charge/Discharge Blocks */}
          {sim.points.map((p) => {
            const cx = xHour(p.hour);
            const bw = colW * 0.56;
            const yTop = yKw(p.netTransformerKw);
            const barH = padT + plotH - yTop;
            const barFill = p.redlineBreached
              ? '#f43f5e'
              : p.hour === selectedHour
                ? '#34d399'
                : p.tier === 'SPIKE'
                  ? '#10b981'
                  : '#0ea5e9';

            // BESS charge/discharge overlay block
            const bessH = Math.min(48, (Math.abs(p.bessPowerKw) / 1400) * 46);
            const bessDisch = p.bessPowerKw >= 0;

            return (
              <g key={`bar-${p.hour}`} className="tou-hour-col" onClick={() => onSelectHour(p.hour)}>
                <rect
                  x={cx - bw / 2}
                  y={yTop}
                  width={bw}
                  height={Math.max(2, barH)}
                  rx={3}
                  fill={barFill}
                  opacity={p.redlineBreached ? 0.92 : p.hour === selectedHour ? 0.9 : 0.62}
                />
                {bessH > 2 && (
                  <rect
                    x={cx - bw * 0.34}
                    y={bessDisch ? yTop - bessH - 2 : padT + plotH - bessH}
                    width={bw * 0.68}
                    height={bessH}
                    rx={2}
                    fill={bessDisch ? '#34d399' : '#22d3ee'}
                    stroke="#040a10"
                    strokeWidth="0.8"
                    opacity={0.92}
                  />
                )}
                {p.redlineBreached && (
                  <text
                    x={cx}
                    y={Math.max(padT + 14, yTop - 6)}
                    textAnchor="middle"
                    fill="#fecdd3"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {p.netTransformerKw}
                  </text>
                )}
                <text
                  x={cx}
                  y={H - 12}
                  textAnchor="middle"
                  fill={p.hour === selectedHour ? '#ffffff' : p.tier === 'SPIKE' ? '#fda4af' : '#94a3b8'}
                  fontSize="10"
                  fontWeight={p.hour === selectedHour || p.tier === 'SPIKE' ? '700' : '500'}
                  fontFamily="monospace"
                >
                  {String(p.hour).padStart(2, '0')}
                </text>
              </g>
            );
          })}

          {/* 4,500 kW Transformer Hard Redline */}
          <line x1={padL} y1={redlineY} x2={W - padR} y2={redlineY} stroke="#f43f5e" strokeWidth="2" strokeDasharray="7 4" />
          <rect x={padL + 6} y={redlineY - 17} width="166" height="15" rx="4" fill="rgba(127,29,29,0.9)" />
          <text x={padL + 12} y={redlineY - 6} fill="#fecdd3" fontSize="10" fontWeight="700">
            主变合同需量红线 4,500 kW
          </text>

          {/* 15% & 92% BESS SoC Guardrail Dashed Lines */}
          <line x1={padL} y1={socMinY} x2={W - padR} y2={socMinY} stroke="#fb7185" strokeWidth="1.4" strokeDasharray="4 3" />
          <line x1={padL} y1={socMaxY} x2={W - padR} y2={socMaxY} stroke="rgba(103,232,249,0.45)" strokeWidth="1" strokeDasharray="3 3" />
          <rect x={W - padR - 144} y={socMinY - 15} width="140" height="14" rx="4" fill="rgba(76,5,25,0.88)" />
          <text x={W - padR - 138} y={socMinY - 5} fill="#fda4af" fontSize="9.5" fontWeight="700">
            BESS 过放红线 15% SoC
          </text>

          {/* PV Output Curve */}
          <path d={pvPath} fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="5 3" opacity={0.85} />

          {/* BESS-02 SoC Trajectory Line */}
          <path
            d={soc2Path}
            fill="none"
            stroke={sim.socGuardPassed ? '#22d3ee' : '#ff4d6d'}
            strokeWidth="2.8"
          />
          {sim.points.map((p) =>
            p.bess2SocPct < SOC_MIN_LIMIT || p.hour === 14 || p.hour === 15 ? (
              <circle
                key={`dot-${p.hour}`}
                cx={xHour(p.hour)}
                cy={ySoc(p.bess2SocPct)}
                r={p.bess2SocPct < SOC_MIN_LIMIT ? 5 : 3.5}
                fill={p.bess2SocPct < SOC_MIN_LIMIT ? '#ff4d6d' : '#22d3ee'}
                stroke="#040a10"
                strokeWidth="1.5"
              />
            ) : null,
          )}
        </svg>
      </div>

      {/* Bottom Interactive Sliders + Action Bar */}
      <div className="sliders-action-row">
        <div className="sliders-grid">
          <label className="slider-box">
            <div>
              <span>BESS-02 谷电修复目标 SoC</span>
              <strong className="val-cyan">{params.bess2ValleySocPct}%</strong>
            </div>
            <input
              type="range"
              min={58}
              max={92}
              step={2}
              value={params.bess2ValleySocPct}
              onChange={(e) => onChangeParams({ ...params, bess2ValleySocPct: Number(e.target.value) })}
            />
          </label>

          <label className="slider-box">
            <div>
              <span>12:00 平段补电功率</span>
              <strong className="val-cyan">+{params.bessFlatChargeKw} kW</strong>
            </div>
            <input
              type="range"
              min={0}
              max={600}
              step={30}
              value={params.bessFlatChargeKw}
              onChange={(e) => onChangeParams({ ...params, bessFlatChargeKw: Number(e.target.value) })}
            />
          </label>

          <label className="slider-box">
            <div>
              <span>14:00 尖峰储能削峰放电</span>
              <strong className={sim.socGuardPassed ? 'val-emerald' : 'val-crimson'}>
                {params.bessSpikeDischargeKw} kW
              </strong>
            </div>
            <input
              type="range"
              min={200}
              max={1200}
              step={20}
              value={params.bessSpikeDischargeKw}
              onChange={(e) => onChangeParams({ ...params, bessSpikeDischargeKw: Number(e.target.value) })}
            />
          </label>

          <label className="slider-box">
            <div>
              <span>EV超充限功 · 冲压微移峰</span>
              <strong className="val-emerald">
                限功 {params.evThrottlePct}% / 移峰 {params.pressShiftMin}m
              </strong>
            </div>
            <div className="dual-sliders">
              <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={params.evThrottlePct}
                onChange={(e) => onChangeParams({ ...params, evThrottlePct: Number(e.target.value) })}
                aria-label="EV超充限功比例"
              />
              <input
                type="range"
                min={0}
                max={45}
                step={5}
                value={params.pressShiftMin}
                onChange={(e) => onChangeParams({ ...params, pressShiftMin: Number(e.target.value) })}
                aria-label="3号冲压线移峰时长"
              />
            </div>
          </label>
        </div>

        <div className="stage-cta-box">
          <div className="cta-kpi-line">
            <span>预计月度综合降本</span>
            <strong className={sim.allGuardrailsPassed ? 'val-emerald' : 'val-amber'}>
              ¥{fmtNum(sim.monthlySavingCny)}/月
            </strong>
          </div>
          <div className="cta-btns">
            <button
              type="button"
              className="primary-cta"
              disabled={submitting || !sim.allGuardrailsPassed}
              onClick={onStagePlan}
              title={sim.allGuardrailsPassed ? '通过全部 DMN 护栏，可安全预演并下发 EMS 组合指令' : '须先满足 4,500 kW 与 15% SoC 双护栏'}
            >
              {submitting ? '正在预演 Diff...' : '🛡 暂存 EMS 调度组合方案'}
            </button>
            <button type="button" className="secondary-cta" onClick={onNextAct}>
              查看调度闭环 →
            </button>
          </div>
          {stagedMessage && <div className="staged-toast">{stagedMessage}</div>}
        </div>
      </div>
    </section>
  );
}
