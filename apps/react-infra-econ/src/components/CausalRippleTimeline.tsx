import type {
  InfraChangeClaimRow,
  InfraContractRow,
  InfraCostVarianceRow,
  InfraEconPeriodRow,
} from '../types';
import { fmtWan } from '../types';

export interface TimelineViewEvent {
  id?: string;
  timestamp?: string;
  date?: string;
  title?: string;
  label?: string;
  description?: string;
  sourceLabel?: string;
  status?: string;
  [key: string]: unknown;
}

interface CausalRippleTimelineProps {
  tunNov: InfraEconPeriodRow | null;
  variances: InfraCostVarianceRow[];
  contracts: InfraContractRow[];
  claims: InfraChangeClaimRow[];
  timelineEvents: TimelineViewEvent[];
  mediaAssets: Array<Record<string, unknown>>;
  mediaLoading: boolean;
  onOpenMediaPreview?: (assetId: string) => void;
  timelineStep: number;
  onTimelineStep: (step: number) => void;
  xrayOpen: boolean;
  onToggleXray: (open: boolean) => void;
  onNextAct: () => void;
}

interface NormalizedEvent {
  date: string;
  title: string;
  detail: string;
  severity: 'red' | 'amber';
  impact: string;
}

export function CausalRippleTimeline({
  tunNov,
  variances,
  contracts,
  claims,
  timelineEvents,
  mediaAssets,
  mediaLoading,
  onOpenMediaPreview,
  timelineStep,
  onTimelineStep,
  xrayOpen,
  onToggleXray,
  onNextAct,
}: CausalRippleTimelineProps) {
  const highRiskContract =
    contracts.find((c) => c.contract_no === 'CON-SUB-2026-088') ??
    contracts
      .slice()
      .sort((a, b) => Number(b.over_budget_amt || 0) - Number(a.over_budget_amt || 0))[0];
  const matContract =
    contracts.find((c) => c.contract_no !== highRiskContract?.contract_no && c.project_code === 'PRJ-TUN-01') ??
    contracts[1];

  const subOver = Number(
    variances.find(
      (v) => v.project_code === 'PRJ-TUN-01' && v.period_month === '2026-11' && v.cost_category === 'SUBCONTRACT',
    )?.cost_overrun_amt ?? 0,
  );
  const matOver = Number(
    variances.find(
      (v) => v.project_code === 'PRJ-TUN-01' && v.period_month === '2026-11' && v.cost_category === 'MATERIAL',
    )?.cost_overrun_amt ?? 0,
  );

  const targetProfit = tunNov
    ? Math.round(Number(tunNov.actual_output_amt || 0) * (Number(tunNov.target_margin_pct || 0) / 100))
    : 0;
  const actualProfit = tunNov ? Math.round(Number(tunNov.gross_profit_amt || 0)) : 0;
  const safeTarget = Math.max(1, targetProfit);

  const dynamicEvents: NormalizedEvent[] = (() => {
    const out: NormalizedEvent[] = [];
    if (timelineEvents.length > 0) {
      for (const ev of timelineEvents.slice(0, 6)) {
        const dt = String(ev.timestamp || ev.date || '').slice(0, 10) || '—';
        const src = String(ev.sourceLabel || ev.label || '本体事件');
        const title = String(ev.title || ev.label || src);
        const desc = String(ev.description || ev.status || src);
        const isHigh = /合同|分包|CON-SUB|CRITICAL|HIGH/i.test(`${title} ${desc} ${src}`);
        out.push({
          date: dt,
          title,
          detail: desc,
          severity: isHigh ? 'red' : 'amber',
          impact: src,
        });
      }
      if (out.length >= 2) return out.slice(0, 4);
    }
    if (highRiskContract) {
      out.push({
        date: String(highRiskContract.signed_date || '—'),
        title: `分包合同：${highRiskContract.contract_no}`,
        detail: `${highRiskContract.vendor_name || ''} · 金额 ${fmtWan(Number(highRiskContract.contract_amount || 0))}万 · 预付 ${highRiskContract.prepayment_ratio_pct ?? '—'}% · 账期 ${highRiskContract.payment_terms_days ?? '—'}天`,
        severity: 'red',
        impact: `敞口 ${fmtWan(Number(highRiskContract.contract_amount || 0))}万`,
      });
    }
    const topClaim = claims.find((c) => c.project_code === 'PRJ-TUN-01') ?? claims[0];
    if (topClaim) {
      out.push({
        date: String(topClaim.claim_date || '—'),
        title: `变更索赔：${topClaim.claim_no}`,
        detail: `${topClaim.claim_reason || '变更挂账'}（状态 ${topClaim.claim_status || '—'}）`,
        severity: 'amber',
        impact: `WIP +${fmtWan(Number(topClaim.claimed_amt || 0))}万`,
      });
    }
    if (tunNov) {
      out.push({
        date: String(tunNov.period_date || tunNov.period_month || '—'),
        title: `现金流缺口：净流 ${fmtWan(Number(tunNov.net_cash_flow_amt || 0))}万`,
        detail: `流入 ${fmtWan(Number(tunNov.cash_in_amt || 0))}万 vs 流出 ${fmtWan(Number(tunNov.cash_out_amt || 0))}万`,
        severity: 'amber',
        impact: `两金 ${tunNov.two_funds_ratio_pct ?? '—'}%`,
      });
      out.push({
        date: String(tunNov.period_month || '—'),
        title: `核算毛利：${tunNov.gross_margin_pct ?? '—'}%`,
        detail: `分包超支 ${fmtWan(subOver)}万 + 主材超支 ${fmtWan(matOver)}万，目标毛利 ${tunNov.target_margin_pct ?? '—'}%`,
        severity: 'red',
        impact: `${tunNov.target_margin_pct ?? '—'}%→${tunNov.gross_margin_pct ?? '—'}%`,
      });
    }
    return out;
  })();

  const safeStep = dynamicEvents.length > 0 ? Math.min(timelineStep, dynamicEvents.length - 1) : 0;

  return (
    <div className="glass-card causal-right-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">因果波纹时间轴 + PROFIT BRIDGE (views.timeline)</span>
          <h3>本体时间轴汇聚与毛利侵蚀瀑布图</h3>
        </div>
        <button
          className={`xray-toggle-btn ${xrayOpen ? 'is-on' : ''}`}
          onClick={() => onToggleXray(!xrayOpen)}
        >
          {xrayOpen ? '⚡ 收起合同穿透' : '⚡ 穿透高危分包合同原件'}
        </button>
      </div>

      <div className={`bridge-xray-wrap ${xrayOpen ? 'xray-active' : ''}`}>
        <div className="bridge-pane">
          <div className="bridge-chart">
            <div className="bridge-col">
              <div className="bridge-val val-emerald">{fmtWan(targetProfit)}万</div>
              <div className="bridge-bar-slot">
                <div className="bridge-bar bar-target" style={{ height: '100%', bottom: '0%' }} />
              </div>
              <div className="bridge-label">
                目标毛利<br /><span>{tunNov ? `${tunNov.target_margin_pct}%` : '—'}</span>
              </div>
            </div>

            <button
              className={`bridge-col bridge-clickable ${xrayOpen ? 'col-xray-focus' : ''}`}
              onClick={() => onToggleXray(!xrayOpen)}
              title={`点击穿透 ${highRiskContract?.contract_no || '分包合同'} 详情与媒体附件`}
            >
              <div className="bridge-val val-crimson">-{fmtWan(subOver)}万</div>
              <div className="bridge-bar-slot">
                <div
                  className="bridge-bar bar-loss"
                  style={{
                    height: `${Math.max(10, Math.min(100, (subOver / safeTarget) * 100))}%`,
                    bottom: `${Math.max(0, Math.min(90, ((safeTarget - subOver) / safeTarget) * 100))}%`,
                  }}
                />
              </div>
              <div className="bridge-label">
                分包超支<br /><span>{highRiskContract?.contract_no || '—'} ⌖</span>
              </div>
            </button>

            <div className="bridge-col">
              <div className="bridge-val val-amber">-{fmtWan(matOver)}万</div>
              <div className="bridge-bar-slot">
                <div
                  className="bridge-bar bar-amber"
                  style={{
                    height: `${Math.max(8, Math.min(100, (matOver / safeTarget) * 100))}%`,
                    bottom: `${Math.max(0, Math.min(90, (actualProfit / safeTarget) * 100))}%`,
                  }}
                />
              </div>
              <div className="bridge-label">
                主材超支<br /><span>{matContract?.contract_no || '—'}</span>
              </div>
            </div>

            <div className="bridge-col">
              <div className="bridge-val val-crimson">{fmtWan(actualProfit)}万</div>
              <div className="bridge-bar-slot">
                <div
                  className="bridge-bar bar-actual"
                  style={{ height: `${Math.max(8, Math.min(100, (actualProfit / safeTarget) * 100))}%`, bottom: '0%' }}
                />
              </div>
              <div className="bridge-label">
                实际毛利<br /><span>{tunNov ? `${tunNov.gross_margin_pct}% ↓` : '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {xrayOpen && <div className="xray-beam-line" aria-hidden="true" />}

        <div className={`pdf-xray-pane ${xrayOpen ? 'pane-visible' : 'pane-collapsed'}`}>
          <div className="pdf-xray-head">
            <span className="pdf-tag">合同本体 + Media SDK 溯源</span>
            <span className="pdf-score">
              {highRiskContract?.erp_status || 'HIGH_RISK'}
            </span>
          </div>
          <div className="pdf-doc-title">
            {highRiskContract?.contract_no || '—'} · {highRiskContract?.vendor_name || ''}
          </div>
          <div className="pdf-clause-box">
            <div className="clause-line clause-red">
              <strong>合同金额与超预算：</strong>
              总价 {fmtWan(Number(highRiskContract?.contract_amount || 0))}万，超预算{' '}
              <em>{fmtWan(Number(highRiskContract?.over_budget_amt || 0))}万</em>。
            </div>
            <div className="clause-line clause-red">
              <strong>预付款比例：</strong>
              当前 <em>{highRiskContract?.prepayment_ratio_pct ?? '—'}%</em>，高预付敞口{' '}
              {fmtWan(Number(highRiskContract?.high_prepay_exposure_amt || 0))}万。
            </div>
            <div className="clause-line clause-amber">
              <strong>付款账期：</strong>
              合同账期 <em>{highRiskContract?.payment_terms_days ?? '—'} 天</em>，未确权索赔{' '}
              {fmtWan(Number(highRiskContract?.unapproved_claim_amt || 0))}万。
            </div>
          </div>
          <div className="pdf-seal-note" data-testid="infra-media-status">
            {mediaLoading ? (
              '正在通过 transport.media.list 读取合同 PDF 附件…'
            ) : mediaAssets.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {mediaAssets.map((a, i) => {
                  const id = String(a.assetId ?? a.id ?? i);
                  const name = String(a.fileName ?? a.name ?? `附件-${i + 1}`);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenMediaPreview?.(id)}
                      style={{ textAlign: 'left', background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer', padding: 0 }}
                    >
                      📄 {name}（点击预览）
                    </button>
                  );
                })}
              </div>
            ) : (
              `当前实例 ${highRiskContract?.contract_no || 'CON-SUB-2026-088'} 尚未挂载 PDF 媒体附件（后端 InfraContract 暂缺 MEDIA_REF 字段）`
            )}
          </div>
        </div>
      </div>

      <div className="ripple-timeline">
        <div className="ripple-track" />
        <div
          className="ripple-progress"
          style={{
            width:
              dynamicEvents.length > 1
                ? `${(safeStep / (dynamicEvents.length - 1)) * 100}%`
                : '0%',
          }}
        />
        <div className="ripple-nodes">
          {dynamicEvents.length === 0 ? (
            <div style={{ fontSize: 12, opacity: 0.7 }}>正在加载本体时间轴事件…</div>
          ) : (
            dynamicEvents.map((ev, idx) => {
              const active = idx <= safeStep;
              const current = idx === safeStep;
              return (
                <button
                  key={`${ev.date}-${idx}`}
                  className={`ripple-step ${active ? 'is-active' : ''} ${current ? 'is-current' : ''} sev-${ev.severity}`}
                  onClick={() => onTimelineStep(idx)}
                >
                  <div className="ripple-dot-wrap">
                    {current && <span className="ripple-wave" />}
                    <span className="ripple-dot" />
                  </div>
                  <span className="ripple-date">{ev.date}</span>
                  <span className="ripple-title">{ev.title}</span>
                  <span className="ripple-impact">{ev.impact}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="event-detail-bar">
        <span className="event-badge">{dynamicEvents[safeStep]?.date || '—'}</span>
        <span className="event-text">
          {dynamicEvents[safeStep]?.detail || '等待 SDK 时间轴数据返回…'}
        </span>
        <button className="next-act-inline" onClick={onNextAct}>
          进入平行宇宙推演 →
        </button>
      </div>
    </div>
  );
}
