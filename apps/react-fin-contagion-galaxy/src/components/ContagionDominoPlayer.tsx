import { useEffect, useMemo, useRef } from 'react';
import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  computeDominoAtDay,
  fmtWan,
  fmtYiOrWan,
  type FinCommercialBillRow,
  type FinCreditFacilityRow,
  type FinEntityRow,
  type FinGuaranteeRow,
  type FinRiskEventRow,
} from '../types';

interface ContagionDominoPlayerProps {
  eastEntities: FinEntityRow[];
  facilitiesNov: FinCreditFacilityRow[];
  guaranteesNov: FinGuaranteeRow[];
  billsNov: FinCommercialBillRow[];
  riskEvents: FinRiskEventRow[];
  dominoDay: number;
  dominoPlaying: boolean;
  onDominoDayChange: (day: number) => void;
  onToggleDominoPlay: () => void;
  diagnosisVerdict?: DecisionVerdictResult | null;
  onNextAct: () => void;
}

const DAY_STOPS = [0, 7, 15, 30, 45, 60, 90];

export function ContagionDominoPlayer({
  eastEntities,
  facilitiesNov,
  guaranteesNov,
  billsNov,
  riskEvents,
  dominoDay,
  dominoPlaying,
  onDominoDayChange,
  onToggleDominoPlay,
  diagnosisVerdict,
  onNextAct,
}: ContagionDominoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const domino = useMemo(
    () => computeDominoAtDay(eastEntities, facilitiesNov, dominoDay),
    [eastEntities, facilitiesNov, dominoDay],
  );

  // Playback timer
  useEffect(() => {
    if (!dominoPlaying) return;
    const id = window.setInterval(() => {
      onDominoDayChange(dominoDay >= 90 ? 0 : Math.min(90, dominoDay + 3));
    }, 260);
    return () => window.clearInterval(id);
  }, [dominoPlaying, dominoDay, onDominoDayChange]);

  // Domino contagion shockwave Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const entMap = new Map<string, FinEntityRow>();
    for (const e of eastEntities) entMap.set(e.entity_id, e);
    const facMap = new Map<string, FinCreditFacilityRow>();
    for (const f of facilitiesNov) facMap.set(f.entity_id, f);

    const render = (now: number) => {
      if (now - lastDraw < 33) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      lastDraw = now;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(300, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = now * 0.001;
      const scale = Math.min(w / 760, h / 540);
      const cx0 = w * 0.5;
      const cy0 = h * 0.52;
      const toScreen = (wx: number, wy: number) => ({ x: cx0 + wx * scale, y: cy0 + wy * scale });

      // Background
      const bg = ctx.createRadialGradient(cx0, cy0, 10, cx0, cy0, Math.max(w, h) * 0.65);
      bg.addColorStop(0, dominoDay >= 15 ? '#200918' : '#0d1326');
      bg.addColorStop(1, '#040711');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Expanding contagion horizon rings scaled by dominoDay
      const maxR = Math.min(w, h) * 0.45;
      const waveProgress = Math.min(1, dominoDay / 60);
      const currentWaveR = 26 + maxR * waveProgress;

      // Red blast zone
      ctx.save();
      const blastGrad = ctx.createRadialGradient(cx0, cy0, 8, cx0, cy0, currentWaveR);
      blastGrad.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
      blastGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.12)');
      blastGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = blastGrad;
      ctx.beginPath();
      ctx.arc(cx0, cy0, currentWaveR, 0, Math.PI * 2);
      ctx.fill();

      // Active shockwave perimeter
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(cx0, cy0, currentWaveR, 0, Math.PI * 2);
      ctx.stroke();

      // Ring day markers
      for (const ring of [
        { r: maxR * 0.28, lbl: 'T+7d/15d 壳公司互保环' },
        { r: maxR * 0.62, lbl: 'T+30d 商票倒灌上游厂' },
        { r: maxR * 0.94, lbl: 'T+60d 14家全面传染' },
      ]) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 6]);
        ctx.beginPath();
        ctx.arc(cx0, cy0, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 10px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.textAlign = 'center';
        ctx.fillText(ring.lbl, cx0, cy0 - ring.r + 13);
      }
      ctx.restore();

      // Edges with active lag propagation
      for (const g of guaranteesNov) {
        const a = entMap.get(g.guarantor_entity_id);
        const b = entMap.get(g.guaranteed_entity_id);
        if (!a || !b) continue;
        const pa = toScreen(a.galaxy_x, a.galaxy_y);
        const pb = toScreen(b.galaxy_x, b.galaxy_y);
        const triggered = dominoDay >= g.contagion_lag_days;
        ctx.save();
        ctx.strokeStyle = triggered
          ? g.is_circle_edge === 1
            ? 'rgba(217, 70, 239, 0.92)'
            : 'rgba(244, 63, 94, 0.85)'
          : 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = triggered ? 2.6 : 1.1;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();

        if (triggered) {
          const prog = (t * 0.85 + g.guarantee_amt * 0.001) % 1;
          ctx.fillStyle = '#fda4af';
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(pa.x + (pb.x - pa.x) * prog, pa.y + (pb.y - pa.y) * prog, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const bill of billsNov) {
        const a = entMap.get(bill.drawer_entity_id);
        const b = entMap.get(bill.endorsee_entity_id);
        if (!a || !b) continue;
        const pa = toScreen(a.galaxy_x, a.galaxy_y);
        const pb = toScreen(b.galaxy_x, b.galaxy_y);
        const triggered = dominoDay >= bill.contagion_lag_days;
        ctx.save();
        ctx.strokeStyle = triggered ? 'rgba(245, 158, 11, 0.88)' : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = triggered ? 2.2 : 1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.restore();
      }

      // Nodes
      for (const e of eastEntities) {
        const p = toScreen(e.galaxy_x, e.galaxy_y);
        const infected = domino.infectedIds.has(e.entity_id);
        const isOrigin = e.entity_id === 'ENT-TRADE-09';
        const r = isOrigin ? 18 : e.entity_role === 'SHELL_SPV' ? 14 : 11;
        const color = infected ? (isOrigin ? '#f43f5e' : e.in_triangle_loop ? '#d946ef' : '#fb7185') : '#334155';

        ctx.save();
        if (infected) {
          const pulse = (t * 1.1 + e.contagion_hop * 0.3) % 1;
          ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - pulse) * 0.7})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + pulse * 20, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = infected ? '#190814' : '#090e1c';
        ctx.strokeStyle = color;
        ctx.lineWidth = infected ? 2.8 : 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.48, 0, Math.PI * 2);
        ctx.fill();

        const short = e.entity_name.replace(/（.*?）/g, '').replace(/(有限公司|股份有限公司|公司)$/g, '').slice(0, 6);
        ctx.font = `${infected ? '700' : '500'} 10.5px -apple-system, "PingFang SC", sans-serif`;
        ctx.fillStyle = infected ? '#ffe4e6' : '#64748b';
        ctx.textAlign = 'center';
        ctx.fillText(short, p.x, p.y + r + 13);

        if (infected) {
          const f = facMap.get(e.entity_id);
          const ecl = f ? f.expected_credit_loss_amt : e.expected_credit_loss_amt;
          ctx.font = '700 9.5px ui-monospace, monospace';
          ctx.fillStyle = '#fda4af';
          ctx.fillText(`T+${e.contagion_day}d · -¥${fmtWan(ecl)}万`, p.x, p.y - r - 6);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [eastEntities, facilitiesNov, guaranteesNov, billsNov, dominoDay, domino.infectedIds]);

  const primaryDiagnosis =
    (diagnosisVerdict?.primary as { label?: string; ruleId?: string } | undefined)?.label ||
    'F1·隐形共控自然人叠加三角交叉互保环（主根因）';

  return (
    <div className="act-grid act2-grid">
      <section className="glass-card domino-stage-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 02 · DOMINO CONTAGION WAVE PLAYER · T+0d → T+90d</span>
            <h2>多米诺违约传染波纹演播器（滞后期 7d / 15d / 30d 链式传导）</h2>
          </div>
          <div className="domino-controls">
            <button
              className={`accent-btn ${dominoPlaying ? 'is-playing' : ''}`}
              onClick={onToggleDominoPlay}
            >
              {dominoPlaying ? '⏸ 暂停传染波' : '⚡ 引爆违约源播放'}
            </button>
          </div>
        </div>

        <div className="domino-canvas-wrap">
          <canvas ref={canvasRef} className="galaxy-canvas" />
          <div className="domino-banner">
            <span className="domino-day-chip">T+{dominoDay}d</span>
            <span className="domino-headline">{domino.stageHeadline}</span>
          </div>
        </div>

        <div className="scrubber-panel">
          <div className="scrubber-top">
            <span className="scrubber-lbl">传染时间轴推演 (Day 0 → Day 90)</span>
            <div className="day-stop-btns">
              {DAY_STOPS.map((d) => (
                <button
                  key={d}
                  className={`day-stop-btn ${dominoDay === d ? 'is-active' : ''}`}
                  onClick={() => onDominoDayChange(d)}
                >
                  T+{d}d
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            step={1}
            value={dominoDay}
            onChange={(e) => onDominoDayChange(Number(e.target.value))}
            className="domino-slider"
            aria-label="多米诺违约传染天数"
          />
        </div>
      </section>

      <aside className="side-stack">
        <div className="glass-card ecl-telemetry-card">
          <div className="card-subhead">
            <span>实时多米诺损失累积</span>
            <span className="pill-danger">波及 {domino.infectedCount} / 14 家主体</span>
          </div>
          <div className="metric-pair-grid">
            <div className="mini-stat">
              <span className="mini-label">当前累积预期损失 ECL</span>
              <strong className="mini-val val-crimson">{fmtYiOrWan(domino.eclWan)}</strong>
              <span className="mini-sub">终态上限 ¥1.38 亿</span>
            </div>
            <div className="mini-stat">
              <span className="mini-label">集团集中度红线</span>
              <strong className="mini-val val-amber">
                {domino.eclWan >= 8000 ? '已击穿' : domino.eclWan >= 3500 ? '逼近警戒' : '初期传导'}
              </strong>
              <span className="mini-sub">红线 ≤ ¥3,500 万</span>
            </div>
          </div>

          {/* Pure SVG Cumulative ECL Step Curve */}
          <div className="ecl-curve-box">
            <div className="ecl-curve-title">T+0d → T+90d 预期信用损失 (ECL) 爆发阶梯曲线</div>
            <svg viewBox="0 0 360 128" className="ecl-svg" aria-label="ECL 传染累积曲线">
              <line x1="28" y1="84" x2="346" y2="84" stroke="rgba(16,185,129,0.55)" strokeDasharray="4 4" strokeWidth="1.2" />
              <text x="344" y="80" textAnchor="end" fill="#34d399" fontSize="9">安全上限 ¥3,500万</text>
              <line x1="28" y1="18" x2="346" y2="18" stroke="rgba(244,63,94,0.45)" strokeDasharray="3 4" strokeWidth="1" />
              <text x="344" y="14" textAnchor="end" fill="#fda4af" fontSize="9">全面沦陷 ¥1.38亿</text>
              {(() => {
                const pts = domino.timelineCurve.map((pt, i) => {
                  const x = 32 + (i / (domino.timelineCurve.length - 1)) * 310;
                  const y = 108 - (pt.eclWan / 14500) * 90;
                  return { x, y, pt };
                });
                const dLine = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                const dArea = `${dLine} L ${pts[pts.length - 1]!.x.toFixed(1)} 108 L 32 108 Z`;
                return (
                  <>
                    <path d={dArea} fill="rgba(244, 63, 94, 0.22)" />
                    <path d={dLine} fill="none" stroke="#f43f5e" strokeWidth="2.4" />
                    {pts.map((p) => {
                      const active = dominoDay >= p.pt.day;
                      return (
                        <g key={p.pt.day}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={dominoDay === p.pt.day ? 5.5 : 3.5}
                            fill={active ? '#fb7185' : '#334155'}
                            stroke="#050814"
                            strokeWidth="1.5"
                          />
                          <text x={p.x} y="122" textAnchor="middle" fill={active ? '#e2e8f0' : '#64748b'} fontSize="8.5">
                            {p.pt.label}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>
        </div>

        <div className="glass-card dmn-verdict-card">
          <div className="card-subhead">
            <span>OMG FEEL 隐形集团穿透归因裁决</span>
            <span className="pill-violet">fin_hidden_group_diagnosis</span>
          </div>
          <div className="verdict-primary">{primaryDiagnosis}</div>
          <ul className="causal-lag-list">
            <li>
              <span className="lag-pill lag-7">lag 7d</span>
              <span>{riskEvents[0]?.event_title || 'ENT-TRADE-09 商票拒付与司法冻结'} → 触发首层代偿</span>
            </li>
            <li>
              <span className="lag-pill lag-15">lag 15d</span>
              <span>3 家壳公司三角互保环（¥1.18亿连带担保）全面引爆交叉违约</span>
            </li>
            <li>
              <span className="lag-pill lag-30">lag 30d</span>
              <span>6 张拒付电子商票倒灌上游 5 家核心制造厂，ECL 冲至 ¥1.38 亿</span>
            </li>
          </ul>
          <button className="next-act-btn" onClick={onNextAct}>
            进入第 3 幕：手术刀点边斩链推演（Plan A vs Plan B） →
          </button>
        </div>
      </aside>
    </div>
  );
}
