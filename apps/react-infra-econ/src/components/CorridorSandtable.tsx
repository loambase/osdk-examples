import type { InfraEconPeriodRow, InfraProjectRow } from '../types';
import { fmtWan } from '../types';

interface CorridorSandtableProps {
  projects: InfraProjectRow[];
  periodsNov: InfraEconPeriodRow[];
  periodsOct: InfraEconPeriodRow[];
  zoomedProject: string | null;
  onZoomProject: (code: string | null) => void;
  onNextAct: () => void;
}

const NODE_COORDS: Record<string, { x: number; y: number; dx: number; dy: number; region: string }> = {
  'PRJ-TUN-01': { x: 245, y: 178, dx: -16, dy: -94, region: '西部走廊 · 陕西/甘肃' },
  'PRJ-BRG-02': { x: 645, y: 196, dx: -194, dy: -94, region: '东部沿海 · 渤海湾' },
  'PRJ-RLY-03': { x: 465, y: 312, dx: 24, dy: -36, region: '南部枢纽 · 粤桂干线' },
};

function severityOf(p?: InfraEconPeriodRow): 'critical' | 'warn' | 'safe' {
  if (!p) return 'safe';
  if (p.gross_margin_pct < 6 || p.two_funds_ratio_pct > 42) return 'critical';
  if (p.two_funds_ratio_pct > 35 || p.net_cash_flow_amt < 0) return 'warn';
  return 'safe';
}

export function CorridorSandtable({
  projects,
  periodsNov,
  periodsOct,
  zoomedProject,
  onZoomProject,
  onNextAct,
}: CorridorSandtableProps) {
  const byCodeNov = new Map(periodsNov.map((r) => [r.project_code, r]));
  const byCodeOct = new Map(periodsOct.map((r) => [r.project_code, r]));
  const tunNov = byCodeNov.get('PRJ-TUN-01');
  const tunOct = byCodeOct.get('PRJ-TUN-01');

  const isTunnelZoomed = zoomedProject === 'PRJ-TUN-01';

  return (
    <div className="act-grid act1-grid">
      <div className="glass-card sandtable-stage">
        <div className="card-head">
          <div>
            <span className="eyebrow">2.5D 地理空间态势沙盘 · 离线矢量引擎</span>
            <h2>全国三大重点工程标段经济走廊</h2>
          </div>
          <div className="head-actions">
            {isTunnelZoomed ? (
              <button className="ghost-btn" onClick={() => onZoomProject(null)}>
                ↩ 返回全景走廊
              </button>
            ) : (
              <button
                className="accent-btn pulse-soft"
                onClick={() => onZoomProject('PRJ-TUN-01')}
              >
                ⌖ 语义缩放 · 钻入西秦岭 K18+300 断层
              </button>
            )}
          </div>
        </div>

        <div className={`sandtable-viewport ${isTunnelZoomed ? 'is-zoomed' : ''}`}>
          {/* Pan-national 2.5D corridor map */}
          <div className={`corridor-layer ${isTunnelZoomed ? 'layer-fade-out' : 'layer-active'}`}>
            <svg viewBox="0 0 820 432" className="corridor-svg" role="img" aria-label="全国工程标段态势沙盘">
              <defs>
                <radialGradient id="gridGlow" cx="35%" cy="42%" r="60%">
                  <stop offset="0%" stopColor="rgba(244,63,94,0.22)" />
                  <stop offset="45%" stopColor="rgba(16,185,129,0.08)" />
                  <stop offset="100%" stopColor="rgba(6,11,16,0)" />
                </radialGradient>
                <linearGradient id="terrainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#12212b" />
                  <stop offset="50%" stopColor="#0b151e" />
                  <stop offset="100%" stopColor="#091118" />
                </linearGradient>
                <filter id="glowRed" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="glowEmerald" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Base isometric plate */}
              <polygon
                points="60,90 730,60 790,340 90,390"
                fill="url(#terrainGrad)"
                stroke="rgba(52,211,153,0.18)"
                strokeWidth="1.2"
              />
              <rect x="0" y="0" width="820" height="420" fill="url(#gridGlow)" />

              {/* Topographic contour lines (offline decorative terrain) */}
              <g fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1">
                <path d="M90,150 Q210,80 340,140 T610,120 T750,180" />
                <path d="M75,210 Q220,145 360,205 T640,185 T765,245" />
                <path d="M80,275 Q240,210 400,260 T670,240 T775,305" />
                <path d="M95,335 Q260,290 450,330 T740,320" />
              </g>
              {/* Ridges around Qinling Tunnel */}
              <g fill="rgba(16,185,129,0.05)" stroke="rgba(52,211,153,0.18)" strokeWidth="1">
                <path d="M135,205 L210,125 L265,165 L315,112 L385,205 Z" />
                <path d="M170,205 L245,148 L330,205 Z" fill="rgba(244,63,94,0.08)" stroke="rgba(244,63,94,0.28)" />
              </g>

              {/* Corridor grid lines */}
              <g stroke="rgba(52,211,153,0.06)" strokeWidth="1">
                {[160, 280, 400, 520, 640].map((x) => (
                  <line key={x} x1={x} y1="68" x2={x + 30} y2="375" />
                ))}
                {[140, 210, 280].map((y) => (
                  <line key={y} x1="72" y1={y} x2="770" y2={y - 16} />
                ))}
              </g>

              {/* Rail / logistics corridor links */}
              <path
                d="M245,178 Q450,115 645,196"
                fill="none"
                stroke="rgba(52,211,153,0.3)"
                strokeWidth="2"
                strokeDasharray="6 6"
                className="dash-flow"
              />
              <path
                d="M245,178 Q320,285 472,318"
                fill="none"
                stroke="rgba(244,63,94,0.45)"
                strokeWidth="2.2"
                strokeDasharray="6 6"
                className="dash-flow"
              />
              <path
                d="M472,318 Q585,280 645,196"
                fill="none"
                stroke="rgba(245,158,11,0.35)"
                strokeWidth="1.8"
                strokeDasharray="5 5"
                className="dash-flow"
              />

              {/* Project Markers */}
              {projects.map((proj) => {
                const coord = NODE_COORDS[proj.project_code] ?? { x: 400, y: 200, dx: -100, dy: -90, region: proj.region_code };
                const pNov = byCodeNov.get(proj.project_code);
                const sev = severityOf(pNov);
                const color = sev === 'critical' ? '#f43f5e' : sev === 'warn' ? '#f59e0b' : '#10b981';
                const glow = sev === 'critical' ? 'url(#glowRed)' : 'url(#glowEmerald)';

                return (
                  <g
                    key={proj.project_code}
                    transform={`translate(${coord.x},${coord.y})`}
                    className="corridor-node"
                    onClick={() => onZoomProject(proj.project_code)}
                  >
                    <circle r="10" fill={color} opacity="0.25" className="pulse-ring" />
                    <circle r="22" fill="none" stroke={color} strokeWidth="1.4" opacity="0.45" className="pulse-ring-slow" />
                    <circle r="9" fill={color} filter={glow} />
                    <circle r="4" fill="#060b10" />

                    {/* Pillar height bar indicating risk exposure */}
                    <rect x="-2" y={sev === 'critical' ? -36 : sev === 'warn' ? -24 : -14} width="4" height={sev === 'critical' ? 28 : sev === 'warn' ? 16 : 8} rx="2" fill={color} opacity="0.85" />

                    {/* Callout card */}
                    <g transform={`translate(${coord.dx}, ${coord.dy})`}>
                      <rect
                        width="206"
                        height="68"
                        rx="10"
                        fill="rgba(10,18,26,0.94)"
                        stroke={color}
                        strokeOpacity="0.68"
                        strokeWidth="1.2"
                      />
                      <text x="12" y="20" fill="#f1f5f9" fontSize="13" fontWeight="700">
                        {proj.project_name}
                      </text>
                      <text x="12" y="38" fill="#94a3b8" fontSize="11">
                        {coord.region} · {proj.project_code}
                      </text>
                      <text x="12" y="56" fill={color} fontSize="12" fontWeight="700">
                        {pNov
                          ? `毛利 ${pNov.gross_margin_pct}% · 两金 ${pNov.two_funds_ratio_pct}%`
                          : '待核算'}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Legend placed cleanly below corridor plate */}
              <g transform="translate(88, 408)" fontSize="11.5" fill="#cbd5e1">
                <circle cx="8" cy="0" r="5" fill="#f43f5e" />
                <text x="20" y="4">严重失血（毛利穿底 + 高风险分包）</text>
                <circle cx="248" cy="0" r="5" fill="#f59e0b" />
                <text x="260" y="4">回款滞后（毛利健康 · 逾期高企）</text>
                <circle cx="486" cy="0" r="5" fill="#10b981" />
                <text x="498" y="4">健康标杆（全指标受控）</text>
              </g>
            </svg>
          </div>

          {/* Semantic Zoom Tunnel Cutaway */}
          <div className={`cutaway-layer ${isTunnelZoomed ? 'layer-active' : 'layer-fade-out'}`}>
            <svg viewBox="0 0 820 420" className="corridor-svg" role="img" aria-label="西秦岭特长隧道 K18+300 断层剖面切片">
              <defs>
                <linearGradient id="rockGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#1b2632" />
                  <stop offset="55%" stopColor="#111a23" />
                  <stop offset="100%" stopColor="#091017" />
                </linearGradient>
                <linearGradient id="faultGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(244,63,94,0.65)" />
                  <stop offset="100%" stopColor="rgba(245,158,11,0.22)" />
                </linearGradient>
              </defs>

              {/* Mountain profile */}
              <path
                d="M20,235 Q155,75 305,112 Q450,42 595,120 Q715,82 800,220 L800,385 L20,385 Z"
                fill="url(#rockGrad)"
                stroke="rgba(52,211,153,0.22)"
                strokeWidth="1.5"
              />
              {/* Geological strata */}
              <path d="M25,215 Q260,185 520,210 T795,220" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1.5" strokeDasharray="8 6" />
              <path d="M25,315 Q320,295 590,322 T795,312" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="1.5" strokeDasharray="6 6" />

              {/* Tunnel tube */}
              <rect x="65" y="232" width="690" height="58" rx="28" fill="#060d14" stroke="#34d399" strokeOpacity="0.48" strokeWidth="2" />
              {/* Subcontract section highlight */}
              <rect x="195" y="234" width="230" height="54" fill="rgba(244,63,94,0.24)" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="6 4" />
              {/* Fault zone F3 slicing vertically */}
              <polygon
                points="465,62 528,72 478,382 405,382"
                fill="url(#faultGrad)"
                stroke="#fb7185"
                strokeWidth="1.6"
              />
              <line x1="496" y1="68" x2="442" y2="380" stroke="#fecdd3" strokeWidth="1" strokeDasharray="4 4" />

              {/* Station mileage markers */}
              {[
                { x: 95, label: 'K16+000' },
                { x: 255, label: 'K17+200' },
                { x: 448, label: 'K18+300 · F3断层' },
                { x: 645, label: 'K19+500' },
                { x: 735, label: 'K20+200' },
              ].map((m) => (
                <g key={m.label} transform={`translate(${m.x}, 290)`}>
                  <line x1="0" y1="0" x2="0" y2="16" stroke={m.label.includes('F3') ? '#f43f5e' : '#64748b'} strokeWidth="1.5" />
                  <text
                    x="0"
                    y="32"
                    textAnchor="middle"
                    fill={m.label.includes('F3') ? '#fda4af' : '#94a3b8'}
                    fontSize={m.label.includes('F3') ? '12' : '11'}
                    fontWeight={m.label.includes('F3') ? '700' : '500'}
                  >
                    {m.label}
                  </text>
                </g>
              ))}

              {/* Pin 1: High-risk subcontract */}
              <g transform="translate(88, 96)">
                <rect width="270" height="82" rx="10" fill="rgba(18,10,16,0.92)" stroke="#f43f5e" strokeWidth="1.4" />
                <text x="14" y="24" fill="#fda4af" fontSize="11" fontWeight="700">暗雷 01 · 宏鑫建工劳务分包段</text>
                <text x="14" y="45" fill="#f8fafc" fontSize="14" fontWeight="700">CON-SUB-2026-088 · 4,800 万</text>
                <text x="14" y="66" fill="#fb7185" fontSize="12">超预算 590 万 · 预付 25% · 无背靠背</text>
              </g>
              <line x1="255" y1="178" x2="305" y2="234" stroke="#f43f5e" strokeWidth="1.8" strokeDasharray="4 4" className="dash-flow" />

              {/* Pin 2: Fault zone WIP */}
              <g transform="translate(528, 72)">
                <rect width="268" height="82" rx="10" fill="rgba(20,16,8,0.92)" stroke="#f59e0b" strokeWidth="1.4" />
                <text x="14" y="24" fill="#fcd34d" fontSize="11" fontWeight="700">暗雷 02 · 围岩 III→V 级恶化</text>
                <text x="14" y="45" fill="#f8fafc" fontSize="14" fontWeight="700">CLM-2026-014 · 1,620 万</text>
                <text x="14" y="66" fill="#fbbf24" fontSize="12">未完成四方签证确权 · 计入合同资产</text>
              </g>
              <line x1="560" y1="154" x2="482" y2="236" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="4 4" className="dash-flow" />

              {/* Bottom title banner */}
              <text x="36" y="44" fill="#34d399" fontSize="12" fontWeight="700" letterSpacing="1.5">
                SEMANTIC ZOOM · 西秦岭特长隧道一标（PRJ-TUN-01）地质剖面微缩切片
              </text>
              <text x="36" y="366" fill="#94a3b8" fontSize="12">
                11月产值超额完成 107.99%（10,000 万），但上述两处风险叠加吞噬 810 万毛利，将净现金流打成 -2,480 万。
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Right telemetry rail */}
      <div className="side-stack">
        <div className="glass-card kpi-alert-card">
          <div className="kpi-alert-top">
            <span className="pill-danger">严重失血 · 虚假繁荣预警</span>
            <span className="mono-dim">2026-11</span>
          </div>
          <h3>西秦岭特长隧道一标（PRJ-TUN-01）</h3>
          <div className="metric-pair-grid">
            <div className="mini-stat">
              <span className="mini-label">产值完成率</span>
              <span className="mini-val val-emerald">{tunNov ? `${tunNov.output_completion_pct}%` : '107.99%'}</span>
              <span className="mini-sub">实际 {fmtWan(tunNov?.actual_output_amt)} 万</span>
            </div>
            <div className="mini-stat">
              <span className="mini-label">综合毛利率</span>
              <span className="mini-val val-crimson">{tunNov ? `${tunNov.gross_margin_pct}%` : '3.4%'}</span>
              <span className="mini-sub">较 10月 {tunOct?.gross_margin_pct ?? 11.5}% 暴跌 ↓</span>
            </div>
            <div className="mini-stat">
              <span className="mini-label">两金占比</span>
              <span className="mini-val val-crimson">{tunNov ? `${tunNov.two_funds_ratio_pct}%` : '46.81%'}</span>
              <span className="mini-sub">突破 35% 集团红线 ↑</span>
            </div>
            <div className="mini-stat">
              <span className="mini-label">经营净现金流</span>
              <span className="mini-val val-crimson">{fmtWan(tunNov?.net_cash_flow_amt)} 万</span>
              <span className="mini-sub">较 10月 +680万 逆转</span>
            </div>
          </div>
        </div>

        <div className="glass-card compact-list-card">
          <div className="card-subhead">
            <span>全集团标段风险定性（2026-11）</span>
            <span className="mono-dim">共 {periodsNov.length} 标段</span>
          </div>
          <div className="project-rank-list">
            {periodsNov.map((p) => {
              const sev = severityOf(p);
              const tag =
                sev === 'critical'
                  ? '盈利恶化 + 变更未确权'
                  : sev === 'warn'
                    ? '纯业主逾期回款型'
                    : '标杆健康标段';
              return (
                <button
                  key={p.econ_key}
                  className={`rank-item sev-${sev} ${zoomedProject === p.project_code ? 'is-selected' : ''}`}
                  onClick={() => onZoomProject(p.project_code === 'PRJ-TUN-01' ? 'PRJ-TUN-01' : null)}
                >
                  <div>
                    <div className="rank-name">{p.project_name}</div>
                    <div className="rank-tag">{tag}</div>
                  </div>
                  <div className="rank-nums">
                    <span className={`num-${sev}`}>毛利 {p.gross_margin_pct}%</span>
                    <span className="rank-sub">两金 {p.two_funds_ratio_pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
          <button className="next-act-btn" onClick={onNextAct}>
            展开 2.5D 本体玻璃栈 &amp; 因果波纹穿透 →
          </button>
        </div>
      </div>
    </div>
  );
}
