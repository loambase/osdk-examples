import type { InfraEconPeriodRow, SimulationOutcome } from '../types';
import { fmtWan } from '../types';

interface ParallelUniverseCurtainProps {
  base: InfraEconPeriodRow;
  outcome: SimulationOutcome;
  curtainPct: number;
  onCurtainChange: (pct: number) => void;
  submitting: boolean;
  stagedMessage: string;
  onStagePlan: () => void;
  onNextAct: () => void;
}

export function ParallelUniverseCurtain({
  base,
  outcome,
  curtainPct,
  onCurtainChange,
  submitting,
  stagedMessage,
  onStagePlan,
  onNextAct,
}: ParallelUniverseCurtainProps) {
  const realMargin = Number(base.gross_margin_pct) || 3.4;
  const realTwoFunds = Number(base.two_funds_ratio_pct) || 46.81;
  const realCash = Number(base.net_cash_flow_amt) || -2480;
  const simMargin = outcome.marginPct;
  const simTwoFunds = outcome.twoFundsRatioPct;
  const simCash = outcome.netCashFlowAmt;

  return (
    <div className="glass-card curtain-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">平行宇宙卷帘 + 幽灵曲线叠加</span>
          <h3>现实宇宙 vs 止损平行宇宙（拖动卷帘对比）</h3>
        </div>
        <span className="recovery-badge">
          综合挽回 / 确权 <strong>{fmtWan(outcome.totalRecoveryAmt)}</strong> 万元
        </span>
      </div>

      {/* Split Curtain Visual Stage */}
      <div className="curtain-stage">
        {/* Background: Parallel Universe (Emerald / Right) */}
        <div className="universe-layer universe-sim">
          <div className="universe-tag tag-green">止损平行宇宙 · PLAN B</div>
          <div className="universe-metrics">
            <div className="u-metric">
              <span>综合毛利率</span>
              <strong className="val-emerald">{simMargin}%</strong>
              <small>+{Number(simMargin - realMargin).toFixed(2)} pp ↑</small>
            </div>
            <div className="u-metric">
              <span>两金占产值比</span>
              <strong className="val-emerald">{simTwoFunds}%</strong>
              <small>{simTwoFunds <= 35 ? '已回归 35% 红线内 ✓' : '持续压降中'}</small>
            </div>
            <div className="u-metric">
              <span>经营净现金流</span>
              <strong className={simCash >= 0 ? 'val-emerald' : 'val-amber'}>
                {simCash >= 0 ? '+' : ''}
                {fmtWan(simCash)} 万
              </strong>
              <small>改善 +{fmtWan(simCash - realCash)} 万</small>
            </div>
          </div>

          <div className="ghost-bars">
            <div className="ghost-row">
              <span>毛利</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-green" style={{ width: `${Math.min(100, (simMargin / 14) * 100)}%` }} />
                <div className="ghost-marker" style={{ left: `${Math.min(100, (realMargin / 14) * 100)}%` }} />
              </div>
              <em>{simMargin}%</em>
            </div>
            <div className="ghost-row">
              <span>两金</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-teal" style={{ width: `${Math.min(100, (simTwoFunds / 55) * 100)}%` }} />
                <div className="ghost-marker" style={{ left: `${Math.min(100, (realTwoFunds / 55) * 100)}%` }} />
              </div>
              <em>{simTwoFunds}%</em>
            </div>
            <div className="ghost-row">
              <span>现金</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-green" style={{ width: `${Math.max(6, Math.min(100, ((simCash + 3000) / 5000) * 100))}%` }} />
                <div className="ghost-marker" style={{ left: `${Math.max(4, Math.min(100, ((realCash + 3000) / 5000) * 100))}%` }} />
              </div>
              <em>{simCash >= 0 ? '+' : ''}{fmtWan(simCash)}</em>
            </div>
          </div>
        </div>

        {/* Foreground clipped: Reality Universe (Crimson / Left) */}
        <div
          className="universe-layer universe-real"
          style={{ clipPath: `inset(0 ${100 - curtainPct}% 0 0)` }}
        >
          <div className="universe-tag tag-red">现实宇宙 · 2026-11</div>
          <div className="universe-metrics">
            <div className="u-metric">
              <span>综合毛利率</span>
              <strong className="val-crimson">{realMargin}%</strong>
              <small>低于目标 11.5%</small>
            </div>
            <div className="u-metric">
              <span>两金占产值比</span>
              <strong className="val-crimson">{realTwoFunds}%</strong>
              <small>击穿 35% 集团红线</small>
            </div>
            <div className="u-metric">
              <span>经营净现金流</span>
              <strong className="val-crimson">{fmtWan(realCash)} 万</strong>
              <small>严重垫资缺口</small>
            </div>
          </div>

          <div className="ghost-bars">
            <div className="ghost-row">
              <span>毛利</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-red" style={{ width: `${Math.min(100, (realMargin / 14) * 100)}%` }} />
                <div className="ghost-outline" style={{ width: `${Math.min(100, (simMargin / 14) * 100)}%` }} />
              </div>
              <em>{realMargin}%</em>
            </div>
            <div className="ghost-row">
              <span>两金</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-red" style={{ width: `${Math.min(100, (realTwoFunds / 55) * 100)}%` }} />
                <div className="ghost-outline" style={{ width: `${Math.min(100, (simTwoFunds / 55) * 100)}%` }} />
              </div>
              <em>{realTwoFunds}%</em>
            </div>
            <div className="ghost-row">
              <span>现金</span>
              <div className="ghost-track">
                <div className="ghost-fill fill-red" style={{ width: `${Math.max(6, Math.min(100, ((realCash + 3000) / 5000) * 100))}%` }} />
                <div className="ghost-outline" style={{ width: `${Math.max(6, Math.min(100, ((simCash + 3000) / 5000) * 100))}%` }} />
              </div>
              <em>{fmtWan(realCash)}</em>
            </div>
          </div>
        </div>

        {/* Curtain Divider Handle */}
        <div className="curtain-divider" style={{ left: `${curtainPct}%` }}>
          <div className="curtain-handle">⇄</div>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={curtainPct}
          onChange={(e) => onCurtainChange(Number(e.target.value))}
          className="curtain-range-overlay"
          aria-label="拖动平行宇宙对比卷帘"
        />
      </div>

      {/* Shadow Mode Proof Strip + Action Staging */}
      <div className="shadow-proof-strip">
        <div className="shadow-pill">
          <span className="shield-icon">🛡</span>
          <div>
            <strong>Shadow Mode 影子陪跑（零写入 ERP）</strong>
            <span>14 天已累计验证 2 份案卷 · 零生产风险 · 可多挽回 ¥2,210 万</span>
          </div>
        </div>
      </div>

      <div className="curtain-actions">
        <button className="primary-cta" disabled={submitting} onClick={onStagePlan}>
          {submitting
            ? '正在预演组合 Action Diff...'
            : '⚡ 采纳止损组合拳（预演 3 张工单 Diff）'}
        </button>
        <button className="ghost-btn" onClick={onNextAct}>
          ⏪ 倒带 33 天看源头拦截
        </button>
      </div>
      {stagedMessage && <div className="stage-status-bar">{stagedMessage}</div>}
    </div>
  );
}
