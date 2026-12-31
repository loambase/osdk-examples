import type { InfraEconPeriodRow, RecoveryLevers, SimulationOutcome } from '../types';
import { PLAN_PRESETS } from '../types';

interface FeasibilityContourMapProps {
  periodsNov: InfraEconPeriodRow[];
  levers: RecoveryLevers;
  outcome: SimulationOutcome;
  activePreset: 'plan_a' | 'plan_b' | 'plan_c' | 'custom';
  onChangeLevers: (levers: RecoveryLevers, preset: 'plan_a' | 'plan_b' | 'plan_c' | 'custom') => void;
}

export function FeasibilityContourMap({
  periodsNov,
  levers,
  outcome,
  activePreset,
  onChangeLevers,
}: FeasibilityContourMapProps) {
  const tunNov = periodsNov.find((p) => p.project_code === 'PRJ-TUN-01');
  const brgNov = periodsNov.find((p) => p.project_code === 'PRJ-BRG-02');
  const rlyNov = periodsNov.find((p) => p.project_code === 'PRJ-RLY-03');

  // Map (twoFundsRatio 15..55, grossMargin 0..16) -> SVG (56..494, 232..24)
  const mapX = (ratio: number) => 56 + ((Math.max(15, Math.min(55, ratio)) - 15) / 40) * 438;
  const mapY = (margin: number) => 232 - (Math.max(0, Math.min(16, margin)) / 16) * 208;

  const baseX = mapX(tunNov?.two_funds_ratio_pct ?? 46.81);
  const baseY = mapY(tunNov?.gross_margin_pct ?? 3.4);
  const simX = mapX(outcome.twoFundsRatioPct);
  const simY = mapY(outcome.marginPct);
  const safeRightX = mapX(35);
  const safeBottomY = mapY(9.5);

  return (
    <div className="glass-card contour-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">决策可行域等高线地形图</span>
          <h3>逃离红色失血深渊 · 翻越 OMG FEEL 安全红线</h3>
        </div>
        <span className={`guard-pill guard-${outcome.guardrailGrade.toLowerCase()}`}>
          {outcome.guardrailLabel}
        </span>
      </div>

      <svg viewBox="0 0 530 272" className="contour-svg" role="img" aria-label="决策可行域等高线地形图">
        <defs>
          <radialGradient id="abyssGrad" cx="85%" cy="88%" r="72%">
            <stop offset="0%" stopColor="rgba(244,63,94,0.42)" />
            <stop offset="50%" stopColor="rgba(245,158,11,0.16)" />
            <stop offset="100%" stopColor="rgba(16,185,129,0.03)" />
          </radialGradient>
          <radialGradient id="plateauGrad" cx="22%" cy="18%" r="60%">
            <stop offset="0%" stopColor="rgba(16,185,129,0.34)" />
            <stop offset="100%" stopColor="rgba(16,185,129,0.04)" />
          </radialGradient>
        </defs>

        {/* Plot area */}
        <rect x="56" y="24" width="438" height="208" rx="8" fill="#081018" stroke="rgba(148,163,184,0.22)" />
        <rect x="56" y="24" width="438" height="208" rx="8" fill="url(#abyssGrad)" />
        <rect x="56" y="24" width={safeRightX - 56} height={safeBottomY - 24} fill="url(#plateauGrad)" />

        {/* Contour rings */}
        <g fill="none" strokeWidth="1" opacity="0.55">
          <ellipse cx={mapX(22)} cy={mapY(13)} rx="86" ry="52" stroke="#10b981" strokeDasharray="3 3" />
          <ellipse cx={mapX(25)} cy={mapY(11.5)} rx="138" ry="82" stroke="#34d399" strokeOpacity="0.4" />
          <ellipse cx={mapX(48)} cy={mapY(3)} rx="74" ry="44" stroke="#f43f5e" strokeDasharray="3 3" />
          <ellipse cx={mapX(47)} cy={mapY(4)} rx="132" ry="74" stroke="#fb7185" strokeOpacity="0.4" />
        </g>

        {/* FEEL Redline Plateau Boundary */}
        <line x1={safeRightX} y1="24" x2={safeRightX} y2={safeBottomY} stroke="#34d399" strokeWidth="2" strokeDasharray="5 4" />
        <line x1="56" y1={safeBottomY} x2={safeRightX} y2={safeBottomY} stroke="#34d399" strokeWidth="2" strokeDasharray="5 4" />
        <text x="66" y="42" fill="#6ee7b7" fontSize="11" fontWeight="700">
          安全高原（两金≤35% &amp; 毛利≥9.5%）
        </text>
        <text x="330" y="218" fill="#fda4af" fontSize="11" fontWeight="700">
          严重失血深渊（双红线击穿）
        </text>

        {/* Axes labels */}
        <g fontSize="10" fill="#94a3b8">
          {[15, 25, 35, 45, 55].map((v) => (
            <text key={v} x={mapX(v)} y="248" textAnchor="middle">{v}%</text>
          ))}
          {[0, 4, 8, 12, 16].map((v) => (
            <text key={v} x="48" y={mapY(v) + 4} textAnchor="end">{v}%</text>
          ))}
          <text x="275" y="266" textAnchor="middle" fill="#cbd5e1" fontSize="11">两金占累计产值比 →</text>
          <text x="14" y="130" textAnchor="middle" fill="#cbd5e1" fontSize="11" transform="rotate(-90 14 130)">综合毛利率 →</text>
        </g>

        {/* Peer projects */}
        {rlyNov && (
          <g transform={`translate(${mapX(rlyNov.two_funds_ratio_pct)}, ${mapY(rlyNov.gross_margin_pct)})`}>
            <circle r="6" fill="#10b981" stroke="#060b10" strokeWidth="1.5" />
            <text x="10" y="4" fill="#a7f3d0" fontSize="10">铺架三标</text>
          </g>
        )}
        {brgNov && (
          <g transform={`translate(${mapX(brgNov.two_funds_ratio_pct)}, ${mapY(brgNov.gross_margin_pct)})`}>
            <circle r="6" fill="#f59e0b" stroke="#060b10" strokeWidth="1.5" />
            <text x="10" y="4" fill="#fde68a" fontSize="10">滨海二标</text>
          </g>
        )}

        {/* Trajectory from Abyss -> Simulated Parallel Universe */}
        <path
          d={`M${baseX},${baseY} Q${(baseX + simX) / 2 - 20},${Math.min(baseY, simY) - 18} ${simX},${simY}`}
          fill="none"
          stroke="#34d399"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          className="dash-flow"
        />

        {/* Reality point */}
        <g transform={`translate(${baseX}, ${baseY})`}>
          <circle r="11" fill="rgba(244,63,94,0.28)" className="pulse-ring" />
          <circle r="7" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
          <text x="-8" y="-12" textAnchor="end" fill="#fda4af" fontSize="11" fontWeight="700">
            现实 ({tunNov?.two_funds_ratio_pct ?? 46.8}%, {tunNov?.gross_margin_pct ?? 3.4}%)
          </text>
        </g>

        {/* Simulated point */}
        <g transform={`translate(${simX}, ${simY})`}>
          <circle r="13" fill="rgba(52,211,153,0.32)" className="pulse-ring" />
          <circle r="8" fill="#10b981" stroke="#fff" strokeWidth="2" />
          <text
            x={simX > 220 ? -14 : 14}
            y={simY < 100 ? 22 : -14}
            textAnchor={simX > 220 ? 'end' : 'start'}
            fill="#6ee7b7"
            fontSize="11"
            fontWeight="700"
          >
            平行宇宙 ({outcome.twoFundsRatioPct}%, {outcome.marginPct}%)
          </text>
        </g>
      </svg>

      {/* Plan A / B / C Presets */}
      <div className="plan-preset-row">
        {PLAN_PRESETS.map((plan) => (
          <button
            key={plan.id}
            className={`plan-chip ${activePreset === plan.id ? 'is-selected' : ''} ${plan.recommended ? 'is-rec' : ''}`}
            onClick={() => onChangeLevers(plan.levers, plan.id)}
          >
            <div className="plan-chip-top">
              <strong>{plan.code}</strong>
              {plan.recommended && <span className="rec-badge">推荐</span>}
            </div>
            <div className="plan-chip-name">{plan.name}</div>
            <div className="plan-chip-sub">{plan.tagline}</div>
          </button>
        ))}
      </div>

      {/* 3 Real Engineering Recovery Levers */}
      <div className="levers-grid">
        <label className="lever-item">
          <div className="lever-head">
            <span>① 宏鑫分包核减 &amp; 补签背靠背</span>
            <strong className="val-emerald">{levers.subcontractCutPct}% · 省 {outcome.subcontractSavedAmt}万</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={levers.subcontractCutPct}
            onChange={(e) =>
              onChangeLevers({ ...levers, subcontractCutPct: Number(e.target.value) }, 'custom')
            }
          />
        </label>

        <label className="lever-item">
          <div className="lever-head">
            <span>② K18+300 断层变更四方签证确权</span>
            <strong className="val-emerald">{levers.claimCertPct}% · 确权 {outcome.claimCertifiedAmt}万</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={levers.claimCertPct}
            onChange={(e) =>
              onChangeLevers({ ...levers, claimCertPct: Number(e.target.value) }, 'custom')
            }
          />
        </label>

        <label className="lever-item">
          <div className="lever-head">
            <span>③ 90天+ 业主逾期应收清收加速</span>
            <strong className="val-emerald">{levers.arCollectPct}% · 回笼 {outcome.arCollectedAmt}万</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={levers.arCollectPct}
            onChange={(e) =>
              onChangeLevers({ ...levers, arCollectPct: Number(e.target.value) }, 'custom')
            }
          />
        </label>
      </div>
    </div>
  );
}
