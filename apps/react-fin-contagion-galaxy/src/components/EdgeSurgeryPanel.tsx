import { useEffect, useRef } from 'react';
import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  fmtWan,
  fmtYiOrWan,
  type FinEntityRow,
  type FinGuaranteeRow,
  type StrategyPreset,
  type SurgeryOutcome,
  type SurgeryState,
} from '../types';

interface EdgeSurgeryPanelProps {
  eastEntities: FinEntityRow[];
  guaranteesNov: FinGuaranteeRow[];
  surgery: SurgeryState;
  activePreset: StrategyPreset;
  outcome: SurgeryOutcome;
  liveGuardrailVerdict?: DecisionVerdictResult | null;
  onSelectPreset: (preset: Exclude<StrategyPreset, 'custom'>) => void;
  onToggleSurgeryFlag: (flag: 'freezeShellLimits' | 'severTriangleLoop' | 'swapCoreCollateral' | 'extendHealthy60d') => void;
  onToggleEdgeCut: (edgeShortId: string) => void;
  onNextAct: () => void;
}

interface HitEdge {
  shortId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
}

function pointToSegDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function EdgeSurgeryPanel({
  eastEntities,
  guaranteesNov,
  surgery,
  activePreset,
  outcome,
  liveGuardrailVerdict,
  onSelectPreset,
  onToggleSurgeryFlag,
  onToggleEdgeCut,
  onNextAct,
}: EdgeSurgeryPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitEdgesRef = useRef<HitEdge[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const entMap = new Map<string, FinEntityRow>();
    for (const e of eastEntities) entMap.set(e.entity_id, e);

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

      // Background tint shifts cleanly with DMN state (emerald safe vs crimson bank-run)
      const bg = ctx.createRadialGradient(cx0, cy0, 12, cx0, cy0, Math.max(w, h) * 0.65);
      bg.addColorStop(0, outcome.dmnPassed ? '#051f1e' : surgery.blanketPull ? '#280710' : '#130c24');
      bg.addColorStop(1, '#040711');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Containment shield ring when Plan B passes DMN
      if (outcome.dmnPassed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(cx0, cy0 - 52 * scale, 185 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 11px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = '#67e8f9';
        ctx.textAlign = 'center';
        ctx.fillText('🛡 外科隔离防火墙 · 违约锁死 ≤ 3 家 · 11 家上游/物流主体零波及', cx0, cy0 - 245 * scale);
        ctx.restore();
      }

      // Clickable Guarantee Edges
      const hitEdges: HitEdge[] = [];
      for (const g of guaranteesNov) {
        const a = entMap.get(g.guarantor_entity_id);
        const b = entMap.get(g.guaranteed_entity_id);
        if (!a || !b) continue;
        const pa = toScreen(a.galaxy_x, a.galaxy_y);
        const pb = toScreen(b.galaxy_x, b.galaxy_y);
        const shortId = g.guarantee_id.replace(/-2026\d\d$/, '');
        const isCut = !surgery.blanketPull && surgery.severedEdgeIds.includes(shortId);
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2;

        ctx.save();
        if (isCut) {
          // Severed edge in two damped segments + glowing cyan scalpel slash icon
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(mx - (pb.x - pa.x) * 0.08, my - (pb.y - pa.y) * 0.08);
          ctx.moveTo(mx + (pb.x - pa.x) * 0.08, my + (pb.y - pa.y) * 0.08);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = '#082f49';
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mx, my, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#67e8f9';
          ctx.font = '700 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✂', mx, my + 4.5);
        } else {
          ctx.strokeStyle = surgery.blanketPull
            ? 'rgba(244, 63, 94, 0.92)'
            : g.is_circle_edge === 1
              ? 'rgba(192, 132, 252, 0.9)'
              : 'rgba(244, 63, 94, 0.7)';
          ctx.lineWidth = g.is_circle_edge === 1 ? 3 : 2;
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();

          const prog = (t * 0.7 + g.guarantee_amt * 0.001) % 1;
          ctx.fillStyle = surgery.blanketPull ? '#fda4af' : '#e879f9';
          ctx.beginPath();
          ctx.arc(pa.x + (pb.x - pa.x) * prog, pa.y + (pb.y - pa.y) * prog, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        hitEdges.push({ shortId, x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, mx, my });
      }
      hitEdgesRef.current = hitEdges;

      // Nodes reflecting Plan A misfire vs Plan B green protection
      for (const e of eastEntities) {
        const p = toScreen(e.galaxy_x, e.galaxy_y);
        const isOrigin = e.entity_id === 'ENT-TRADE-09';
        const isShell = e.entity_role === 'SHELL_SPV';
        const isProtected = outcome.protectedEntityIds.has(e.entity_id);
        const isMisfired = surgery.blanketPull && (e.entity_role === 'UPSTREAM_MFG' || e.entity_role === 'LOGISTICS_NODE');
        const isFrozenShell = !surgery.blanketPull && surgery.freezeShellLimits && isShell;

        const r = isOrigin ? 17 : isShell ? 14 : 11.5;
        const color = isProtected
          ? '#10b981'
          : isFrozenShell
            ? '#22d3ee'
            : isMisfired || isOrigin
              ? '#f43f5e'
              : '#c084fc';

        ctx.save();
        ctx.fillStyle = '#070b18';
        ctx.strokeStyle = color;
        ctx.lineWidth = isProtected || isMisfired ? 2.8 : 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
        ctx.fill();

        const short = e.entity_name.replace(/（.*?）/g, '').replace(/(有限公司|股份有限公司|公司)$/g, '').slice(0, 6);
        ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
        ctx.fillStyle = isProtected ? '#a7f3d0' : isMisfired ? '#fda4af' : '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.fillText(short, p.x, p.y + r + 13);

        if (isFrozenShell) {
          ctx.font = '700 9px ui-monospace, monospace';
          ctx.fillStyle = '#67e8f9';
          ctx.fillText('❄ 未用额度已冻', p.x, p.y - r - 6);
        } else if (isProtected && (e.entity_id === 'ENT-MFG-01' || e.entity_id === 'ENT-MFG-02')) {
          ctx.font = '700 9px ui-monospace, monospace';
          ctx.fillStyle = '#34d399';
          ctx.fillText('✓ 核心应收已置换', p.x, p.y - r - 6);
        } else if (isMisfired) {
          ctx.font = '700 9px ui-monospace, monospace';
          ctx.fillStyle = '#fb7185';
          ctx.fillText('⚠ 抽贷误杀挤兑', p.x, p.y - r - 6);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [eastEntities, guaranteesNov, surgery, outcome]);

  const effectiveGrade =
    (liveGuardrailVerdict?.grade as string | undefined) ||
    ((liveGuardrailVerdict?.gateTriggered as { output?: { grade?: string } } | undefined)?.output?.grade) ||
    outcome.dmnGrade;

  return (
    <div className="act-grid act3-grid">
      <section className="glass-card surgery-canvas-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 03 · CLICK-EDGE-TO-CUT COUNTERFACTUAL SURGERY</span>
            <h2>手术刀点边斩链沙盘（直接点击紫色高危互保边 ✂ 斩断传染）</h2>
          </div>
          <div className="preset-switch">
            <button
              className={`preset-btn ${activePreset === 'plan_a' ? 'is-danger-active' : ''}`}
              onClick={() => onSelectPreset('plan_a')}
            >
              Plan A · 全链抽贷 (反例)
            </button>
            <button
              className={`preset-btn ${activePreset === 'plan_b' ? 'is-safe-active' : ''}`}
              onClick={() => onSelectPreset('plan_b')}
            >
              Plan B · 精准外科斩链 (推荐)
            </button>
          </div>
        </div>

        <div className="surgery-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="galaxy-canvas is-scalpel"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const y = e.clientY - rect.top;
              for (const edge of hitEdgesRef.current) {
                if (pointToSegDist(x, y, edge.x1, edge.y1, edge.x2, edge.y2) <= 14) {
                  onToggleEdgeCut(edge.shortId);
                  return;
                }
              }
            }}
          />
          <div className={`dmn-float-banner ${outcome.dmnPassed ? 'is-green' : 'is-red'}`}>
            <strong>{outcome.dmnPassed ? '✓ OMG FEEL 护栏全绿' : '✕ OMG FEEL 红线拦截'}</strong>
            <span>{outcome.dmnHeadline}</span>
          </div>
        </div>

        <div className="surgery-toggles-grid">
          <button
            className={`surg-toggle ${surgery.freezeShellLimits && !surgery.blanketPull ? 'is-on' : ''}`}
            onClick={() => onToggleSurgeryFlag('freezeShellLimits')}
          >
            <span>① 冻结 3 家壳公司未用授信</span>
            <strong>拦截 ¥6,200 万</strong>
          </button>
          <button
            className={`surg-toggle ${surgery.severTriangleLoop && !surgery.blanketPull ? 'is-on' : ''}`}
            onClick={() => onToggleSurgeryFlag('severTriangleLoop')}
          >
            <span>② 斩断三角交叉互保连带边</span>
            <strong>已斩 {surgery.severedEdgeIds.length} / 5 边</strong>
          </button>
          <button
            className={`surg-toggle ${surgery.swapCoreCollateral && !surgery.blanketPull ? 'is-on' : ''}`}
            onClick={() => onToggleSurgeryFlag('swapCoreCollateral')}
          >
            <span>③ 上游优质厂置换核心应收质押</span>
            <strong>押覆 → 84.5%</strong>
          </button>
          <button
            className={`surg-toggle ${surgery.extendHealthy60d && !surgery.blanketPull ? 'is-on' : ''}`}
            onClick={() => onToggleSurgeryFlag('extendHealthy60d')}
          >
            <span>④ 健康制造厂 60 天流动性展期</span>
            <strong>0 家误杀挤兑</strong>
          </button>
        </div>
      </section>

      <aside className="side-stack">
        <div className="glass-card comparison-card">
          <div className="card-subhead">
            <span>反事实方案对比 · Plan A vs Plan B</span>
            <span className={`grade-chip grade-${effectiveGrade.toLowerCase()}`}>
              FEEL: {effectiveGrade}
            </span>
          </div>

          <div className="plan-compare-table">
            <div className="pct-head">
              <span>核心风控指标</span>
              <span>Plan A 抽贷</span>
              <span>当前推演</span>
            </div>
            <div className="pct-row">
              <span>传染波及企业数</span>
              <strong className="val-crimson">13 家 (误杀9)</strong>
              <strong className={outcome.infectedCount <= 3 ? 'val-emerald' : 'val-crimson'}>
                {outcome.infectedCount} 家 {outcome.infectedCount <= 3 ? '✓ ≤3' : ''}
              </strong>
            </div>
            <div className="pct-row">
              <span>预期信用损失 ECL</span>
              <strong className="val-crimson">¥1.12 亿</strong>
              <strong className={outcome.eclWan <= 3500 ? 'val-emerald' : 'val-crimson'}>
                {fmtYiOrWan(outcome.eclWan)}
              </strong>
            </div>
            <div className="pct-row">
              <span>相比无干预净减损</span>
              <strong className="val-amber">¥2,600 万</strong>
              <strong className="val-emerald">+{fmtYiOrWan(outcome.savedEclWan)}</strong>
            </div>
            <div className="pct-row">
              <span>有效押品覆盖率</span>
              <strong className="val-crimson">44.0%</strong>
              <strong className={outcome.collateralCoveragePct >= 75 ? 'val-emerald' : 'val-amber'}>
                {outcome.collateralCoveragePct}%
              </strong>
            </div>
            <div className="pct-row">
              <span>互保环杠杆倍数</span>
              <strong className="val-crimson">6.40×</strong>
              <strong className={outcome.circleLeverageRatio <= 2.2 ? 'val-emerald' : 'val-amber'}>
                {outcome.circleLeverageRatio}×
              </strong>
            </div>
          </div>

          <div className="saved-hero-box">
            <span>外科斩链净挽回 ECL 资本金</span>
            <strong className={outcome.savedEclWan >= 10000 ? 'val-emerald' : 'val-amber'}>
              {fmtYiOrWan(outcome.savedEclWan)}
            </strong>
            <small>
              冻结未用授信 ¥{fmtWan(outcome.frozenLimitWan)} 万 · 保护 {outcome.healthySavedCount} 家产业链健康企业
            </small>
          </div>
        </div>

        <div className="glass-card guardrail-list-card">
          <div className="card-subhead">
            <span>fin_concentration_guardrail 实时规则核验</span>
            <span className="mono-dim">{outcome.dmnPassed ? 'ALL PASS' : `${outcome.breachedRules.length} BREACH`}</span>
          </div>
          {outcome.dmnPassed ? (
            <ul className="guard-pass-list">
              <li>✓ 单一集团穿透授信集中度压降至 ¥1.83 亿（&lt; ¥2.0 亿红线）</li>
              <li>✓ 预期信用损失 ECL = ¥2,900 万（≤ ¥3,500 万红线，不良率受控）</li>
              <li>✓ 有效押品覆盖率 84.5%（≥ 75% 安全标准）</li>
              <li>✓ 互保环解耦杠杆 1.60×，健康上游制造厂零误杀挤兑</li>
            </ul>
          ) : (
            <ul className="guard-fail-list">
              {outcome.breachedRules.map((r) => (
                <li key={r}>✕ {r}</li>
              ))}
            </ul>
          )}

          <button className="next-act-btn" onClick={onNextAct}>
            进入第 4 幕：受控执行 stageActionPlan & CLS 脱敏双人审批 →
          </button>
        </div>
      </aside>
    </div>
  );
}
