import { useMemo } from 'react';
import {
  fmtSignedWan,
  fmtWan,
  fmtYuan,
  type BaselineAggregate,
  type MktEcActionTicketRow,
  type MktEcProfitPeriodRow,
  type StopBleedLevers,
  type StopBleedOutcome,
} from '../types';

interface ExecutionLoopPanelProps {
  base: BaselineAggregate;
  levers: StopBleedLevers;
  outcome: StopBleedOutcome;
  tickets: MktEcActionTicketRow[];
  allProfits: MktEcProfitPeriodRow[];
  submitting: boolean;
  stagedMessage: string;
  onStagePlan: () => void;
  onBackToStart: () => void;
}

export function ExecutionLoopPanel({
  base,
  levers,
  outcome,
  tickets,
  allProfits,
  submitting,
  stagedMessage,
  onStagePlan,
  onBackToStart,
}: ExecutionLoopPanelProps) {
  // Real multi-period trend from live MktEcProfitPeriod ontology rows
  const trendPoints = useMemo(() => {
    const periods = [
      { code: '20261031', label: '10月基线' },
      { code: '20261130', label: '11月失血峰值' },
      { code: '20261210', label: '12月双十二' },
      { code: '20270115', label: '1月止损回正' },
    ];
    return periods.map((p) => {
      const rows = allProfits.filter((r) => r.period_date === p.code);
      const gmv = rows.reduce((s, r) => s + (Number(r.gross_gmv) || 0), 0);
      const refund = rows.reduce((s, r) => s + (Number(r.refund_amount) || 0), 0);
      const profit = rows.reduce((s, r) => s + (Number(r.net_profit) || 0), 0);
      const retRate = gmv > 0 ? (refund / gmv) * 100 : 0;
      return { ...p, gmv, refund, profit, retRate };
    });
  }, [allProfits]);

  const stagedDrafts = useMemo(
    () => [
      {
        badge: 'P0 · 供应链品控',
        action: 'FREEZE_BATCH_AND_KOL',
        title: `下架隔离偏码批次 BATCH-202611-B（${levers.batchIsolatePct}%）并切换顺丰加厚箱`,
        saved: outcome.batchReturnSaved + outcome.refundOnlySaved,
        target: 'MktEcActionTicket · SKU-COAT-901',
      },
      {
        badge: 'P0 · 千川投放',
        action: 'PAUSE_AD_AND_PRICE_FIX',
        title: `精准关停低效千川计划（控投 -${levers.adCutPct}%），锁死 GMV 跌幅 ≤ 25% 红线`,
        saved: outcome.adSpendSaved,
        target: 'MktEcActionTicket · AD-901-11 / AD-1101',
      },
      {
        badge: 'P0 · 媒介采买',
        action: 'SWITCH_PURE_COMMISSION',
        title: `达人专场 KOL-LIVE-1108 / CAMP-1101 取消坑位费改纯佣（${levers.kolFeeToCommPct}%）`,
        saved: outcome.kolFeeSaved,
        target: 'MktEcActionTicket · KOL-LIVE-1108',
      },
    ],
    [levers, outcome],
  );

  const verifiedTotalSaved = useMemo(
    () =>
      tickets
        .filter((t) => String(t.status).toUpperCase() === 'VERIFIED')
        .reduce((s, t) => s + (Number(t.actual_saved_amount) || 0), 0),
    [tickets],
  );

  return (
    <div className="act-grid act4-grid">
      {/* Left: Controlled Execution Bundle + Live Ticket Ledger */}
      <section className="glass-card exec-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 04 · CONTROLLED EXECUTION &amp; /INBOX APPROVAL</span>
            <h2>受控执行防爆闸 · 3 张止血工单一键暂存审批</h2>
          </div>
          <button
            className="btn-stage-plan btn-stage-sm"
            disabled={submitting}
            onClick={onStagePlan}
          >
            {submitting ? '预演校验中...' : '触发三合一防爆暂存'}
          </button>
        </div>

        <div className="draft-bundle-list">
          {stagedDrafts.map((d, idx) => (
            <div key={d.action} className="draft-card">
              <div className="draft-num">0{idx + 1}</div>
              <div className="draft-body">
                <div className="draft-meta">
                  <span className="badge-critical">{d.badge}</span>
                  <span className="mono-dim">{d.target}</span>
                </div>
                <strong>{d.title}</strong>
              </div>
              <div className="draft-save">
                <span>预计挽回</span>
                <strong className="val-emerald">{fmtSignedWan(d.saved)}</strong>
              </div>
            </div>
          ))}
        </div>

        {stagedMessage && <div className="staged-toast">{stagedMessage}</div>}

        <div className="ledger-block">
          <div className="ledger-head">
            <strong>实时本体工单台账（MktEcActionTicket · 共 {tickets.length} 条）</strong>
            <span className="val-emerald">历史已核验实测挽回 {fmtYuan(verifiedTotalSaved)}</span>
          </div>
          <div className="ledger-table">
            {tickets.slice(0, 6).map((t) => {
              const verified = String(t.status).toUpperCase() === 'VERIFIED';
              return (
                <div key={t.ticket_id} className="ledger-row">
                  <span className="mono-id">{t.ticket_id}</span>
                  <span className="ledger-sku">{t.sku_id}</span>
                  <span className="ledger-desc">{t.root_cause_label}</span>
                  <span className={`ledger-status ${verified ? 'st-ok' : 'st-open'}`}>
                    {verified ? '已核验' : t.status}
                  </span>
                  <strong className="val-emerald">
                    {fmtYuan(verified ? t.actual_saved_amount : t.target_saved_amount)}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right: T+7d / T+30d Feedback Verification Loop */}
      <section className="glass-card loop-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">CLOSED-LOOP TELEMETRY · T+7D / T+30D</span>
            <h2>变更回流验真 · 退货率收敛与净利翻正轨迹</h2>
          </div>
          <button className="btn-ghost-emerald" onClick={onBackToStart}>
            返回第 1 幕 ↺
          </button>
        </div>

        <div className="loop-kpi-row">
          <div className="loop-kpi">
            <span>当前期真实净利</span>
            <strong className="val-crimson">{fmtSignedWan(base.netProfit)}</strong>
          </div>
          <div className="loop-kpi">
            <span>止血目标净利</span>
            <strong className="val-emerald">{fmtSignedWan(outcome.afterNetProfit)}</strong>
          </div>
          <div className="loop-kpi">
            <span>退货率压降目标</span>
            <strong className="val-gold">
              {base.blendedReturnRatePct.toFixed(1)}% → {outcome.afterReturnRatePct}%
            </strong>
          </div>
        </div>

        {/* SVG Closed-Loop Trajectory */}
        <div className="trend-svg-wrap">
          <svg viewBox="0 0 540 248" className="trend-svg" role="img" aria-label="多期净利与退货率回流验真曲线">
            {/* Horizontal 0 line */}
            <line x1="48" y1="138" x2="516" y2="138" stroke="rgba(244,63,94,0.45)" strokeDasharray="5 4" />
            <text x="42" y="142" textAnchor="end" fill="#fda4af" fontSize="10">0</text>
            <text x="42" y="54" textAnchor="end" fill="#34d399" fontSize="10">+15万</text>
            <text x="42" y="212" textAnchor="end" fill="#fb7185" fontSize="10">-15万</text>

            {/* Polyline for Net Profit across live periods */}
            {(() => {
              const pts = trendPoints.map((tp, idx) => {
                const x = 92 + idx * 130;
                const wan = tp.profit / 10000;
                const clamped = Math.max(-14, Math.min(16, wan));
                const y = 138 - (clamped / 16) * 86;
                return { ...tp, x, y, wan };
              });
              const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              return (
                <>
                  <path d={pathD} fill="none" stroke="#34d399" strokeWidth="2.8" />
                  {pts.map((p) => {
                    const isNeg = p.profit < 0;
                    return (
                      <g key={p.code}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="7"
                          fill={isNeg ? '#f43f5e' : '#10b981'}
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <text
                          x={p.x}
                          y={isNeg ? p.y + 20 : p.y - 14}
                          textAnchor="middle"
                          fill={isNeg ? '#fda4af' : '#6ee7b7'}
                          fontSize="11.5"
                          fontWeight="800"
                        >
                          {p.wan >= 0 ? `+¥${p.wan.toFixed(1)}万` : `-¥${Math.abs(p.wan).toFixed(1)}万`}
                        </text>
                        <text
                          x={p.x}
                          y="234"
                          textAnchor="middle"
                          fill="#cbd5e1"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {p.label}
                        </text>
                        <text
                          x={p.x}
                          y="246"
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="9.5"
                        >
                          退货 {p.retRate.toFixed(0)}%
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
        </div>

        <div className="verify-checklist">
          <div className="vc-item">
            <span className="vc-check">✓</span>
            <span>Dry-Run 字段级前置校验与 DMN 护栏审计留痕</span>
          </div>
          <div className="vc-item">
            <span className="vc-check">✓</span>
            <span>工单写入 MktEcActionTicket 并进入 /inbox 双人审批流</span>
          </div>
          <div className="vc-item">
            <span className="vc-check">✓</span>
            <span>T+7d 自动回拉退货率与真实净利，形成实测核验闭环（历史实测 ¥{fmtWan(verifiedTotalSaved)}万）</span>
          </div>
        </div>
      </section>
    </div>
  );
}
