import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  fmtSignedWan,
  fmtWan,
  fmtYuan,
  type MktEcAdSpendRow,
  type MktEcKolCampaignRow,
  type MktEcProductionBatchRow,
  type MktEcProfitPeriodRow,
  type MktEcRefundRow,
  type MktEcReturnPeriodRow,
} from '../types';

export interface CausalDeltaEntry {
  var?: string;
  before?: number;
  after?: number;
  change?: number;
}

interface CausalAnatomyPanelProps {
  anatomyStep: number;
  onAnatomyStep: (step: number) => void;
  profits: MktEcProfitPeriodRow[];
  returns: MktEcReturnPeriodRow[];
  batches: MktEcProductionBatchRow[];
  kols: MktEcKolCampaignRow[];
  adSpends: MktEcAdSpendRow[];
  refunds: MktEcRefundRow[];
  causalDeltas: CausalDeltaEntry[];
  netProfitVerdict: DecisionVerdictResult | null;
  returnVerdict: DecisionVerdictResult | null;
  kolVerdict: DecisionVerdictResult | null;
  onNextAct: () => void;
}

export function CausalAnatomyPanel({
  anatomyStep,
  onAnatomyStep,
  profits,
  returns,
  batches,
  kols,
  adSpends,
  refunds,
  causalDeltas,
  netProfitVerdict,
  returnVerdict,
  kolVerdict,
  onNextAct,
}: CausalAnatomyPanelProps) {
  const heroOct = profits.find((p) => p.sku_id === 'SKU-COAT-901' && p.period_date === '20261031');
  const heroNov =
    profits.find((p) => p.sku_id === 'SKU-COAT-901' && p.period_date === '20261130') ??
    profits
      .filter((p) => p.period_date === '20261130')
      .sort((a, b) => Number(a.net_profit || 0) - Number(b.net_profit || 0))[0];
  const badBatch =
    batches.find((b) => b.batch_id === 'BATCH-202611-B') ??
    batches.slice().sort((a, b) => Number(b.defect_batch_qty || 0) - Number(a.defect_batch_qty || 0))[0];
  const goodBatch =
    batches.find((b) => b.batch_id === 'BATCH-202611-A') ??
    batches.slice().sort((a, b) => Number(a.defect_batch_qty || 0) - Number(b.defect_batch_qty || 0))[0];
  const badKol =
    kols.find((k) => k.campaign_id === 'KOL-LIVE-1108') ??
    kols.slice().sort((a, b) => Number(a.net_profit || 0) - Number(b.net_profit || 0))[0];
  const badRet =
    returns.find((r) => r.return_key === 'RET-901-B-20261130') ??
    returns.slice().sort((a, b) => Number(b.return_rate_pct || 0) - Number(a.return_rate_pct || 0))[0];

  const heroAdSpend = adSpends
    .filter((a) => a.sku_id === (heroNov?.sku_id || 'SKU-COAT-901'))
    .reduce((s, a) => s + Number(a.ad_spend || 0), 0);
  const totalRefundOnly = refunds.reduce((s, r) => s + Number(r.refund_only_amount || 0), 0);
  const totalReturnAmt = returns
    .filter((r) => r.period_date === '20261130')
    .reduce((s, r) => s + Number(r.return_amount || 0), 0);
  const totalKolLoss = kols
    .filter((k) => Number(k.loss_amount || 0) > 0)
    .reduce((s, k) => s + Number(k.loss_amount || 0), 0);
  const totalAdLoss = adSpends.reduce((s, a) => s + Number(a.ad_spend || 0), 0);
  const totalBleedDenom = Math.max(1, totalReturnAmt + totalAdLoss + totalKolLoss);
  const shareRet = Math.round((totalReturnAmt / totalBleedDenom) * 100);
  const shareAd = Math.round((totalAdLoss / totalBleedDenom) * 100);
  const shareKol = Math.max(0, 100 - shareRet - shareAd);

  const npPrimaryLabel =
    String((netProfitVerdict?.primary as Record<string, unknown> | undefined)?.label || '') ||
    (netProfitVerdict?.status ? `裁决状态：${netProfitVerdict.status}` : '等待后端 DMN 裁决…');
  const retPrimaryLabel =
    String((returnVerdict?.primary as Record<string, unknown> | undefined)?.label || '') ||
    (returnVerdict?.status ? `裁决状态：${returnVerdict.status}` : '等待后端 DMN 裁决…');
  const kolGradeLabel =
    String(kolVerdict?.gradeLabel || '') ||
    (kolVerdict?.grade ? `等级：${kolVerdict.grade}` : '等待后端 DMN 裁决…');

  const causalHint = (() => {
    const td = causalDeltas.find((d) => d.var === 'MktEcProfitPeriod.mkt_ec_net_loss_amount');
    if (!td || typeof td.change !== 'number') return '';
    return ` · 因果仿真净亏变化 ${fmtSignedWan(td.change)}`;
  })();

  const healthyNovCount = profits.filter(
    (p) => p.period_date === '20261130' && Number(p.net_profit || 0) > 0,
  ).length;

  const hypotheses = [
    {
      step: 0,
      code: 'H0',
      status: 'FALSIFIED' as const,
      badge: '已证伪',
      title: '直觉假说：大促满减折扣过大导致全线亏损',
      evidence: `同期 11 月仍有 ${healthyNovCount} 个健康 SKU 保持盈利；${heroOct?.sku_id || 'SKU'} 在 10 月（${goodBatch?.batch_id || '合格批次'}）退货率仅 ${heroOct?.return_rate_pct ?? '—'}%、净利 ${fmtYuan(Number(heroOct?.net_profit ?? 0))}，排除单一价格战假说。`,
    },
    {
      step: 1,
      code: 'H1',
      status: 'CONFIRMED' as const,
      badge: `主因 #1 · 约 ${shareRet}%`,
      title: `瑕疵批次 ${badBatch?.batch_id || '—'} + 破损仅退款`,
      evidence: `${badBatch?.factory_name || '代工厂'}批次瑕疵 ${badBatch?.defect_batch_qty ?? 0} 件，带动 ${badRet?.sku_id || '—'} 退货率升至 ${badRet?.return_rate_pct ?? '—'}%，累计仅退款纯损 ¥${fmtWan(totalRefundOnly)}万（${badRet?.top_reason || '质量/物流问题'}）。`,
    },
    {
      step: 2,
      code: 'H2',
      status: 'CONFIRMED' as const,
      badge: `主因 #2 · 约 ${shareAd}%`,
      title: '千川投放未联动后端退货/批次信号',
      evidence: `${heroNov?.sku_id || '头号爆款'} 累计广告投入 ¥${fmtWan(heroAdSpend)}万，全店在册投放 ¥${fmtWan(totalAdLoss)}万，高退货期间持续加仓放大净利亏损${causalHint}。`,
    },
    {
      step: 3,
      code: 'H3',
      status: 'CONFIRMED' as const,
      badge: `主因 #3 · 约 ${shareKol}%`,
      title: `达人专场 ${badKol?.campaign_id || '—'} 高坑位费击穿 ROI`,
      evidence: `${badKol?.kol_name || '专场达人'} 固定坑位费 ¥${fmtWan(Number(badKol?.slot_fee ?? 0))}万，净亏 ¥${fmtWan(Number(badKol?.loss_amount ?? 0))}万，真实结算 ROI 仅 ${badKol?.true_roi ?? '—'}。`,
    },
  ];

  const octMarginPct = heroOct
    ? ((Number(heroOct.net_profit || 0) / Math.max(1, Number(heroOct.gross_gmv || 1))) * 100).toFixed(1)
    : '—';
  const novMarginPct = heroNov
    ? ((Number(heroNov.net_profit || 0) / Math.max(1, Number(heroNov.gross_gmv || 1))) * 100).toFixed(1)
    : '—';

  return (
    <div className="act-grid act2-grid">
      <section className="glass-card anatomy-graph-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 02 · ONTOLOGY MULTI-HOP CAUSAL CHAIN</span>
            <h2>本体 4 跳因果归因链 · 三杀失血路径透视</h2>
          </div>
          <span className="pill-amber">场景: mkt_ec_closed_loop</span>
        </div>

        <div className="causal-svg-wrap">
          <svg viewBox="0 0 760 286" className="causal-svg" role="img" aria-label="电商四跳因果图谱">
            <defs>
              <marker id="arrowRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
              </marker>
              <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f97316" />
              </marker>
              <marker id="arrowViolet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#c084fc" />
              </marker>
            </defs>

            <path d="M 184 74 C 228 74, 232 74, 272 74" fill="none" stroke={anatomyStep === 1 ? '#ff2a55' : 'rgba(244,63,94,0.65)'} strokeWidth={anatomyStep === 1 ? 3.5 : 2.2} markerEnd="url(#arrowRed)" className="causal-flow-line" />
            <text x="228" y="59" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontWeight="700">批次瑕疵</text>

            <path d="M 434 74 C 468 74, 472 74, 506 74" fill="none" stroke={anatomyStep === 1 ? '#ff2a55' : 'rgba(244,63,94,0.65)'} strokeWidth={anatomyStep === 1 ? 3.5 : 2.2} markerEnd="url(#arrowRed)" className="causal-flow-line" />
            <text x="470" y="62" textAnchor="middle" fill="#fda4af" fontSize="10">归集退货</text>

            <path d="M 656 96 C 680 124, 680 144, 656 168" fill="none" stroke="#f43f5e" strokeWidth="2.6" markerEnd="url(#arrowRed)" className="causal-flow-line" />

            <path d="M 556 112 C 510 152, 468 176, 434 196" fill="none" stroke={anatomyStep === 3 ? '#d8b4fe' : 'rgba(192,132,252,0.65)'} strokeWidth={anatomyStep === 3 ? 3.2 : 2} markerEnd="url(#arrowViolet)" className="causal-flow-line" />
            <text x="515" y="160" textAnchor="middle" fill="#e9d5ff" fontSize="9.5" fontWeight="700">高退货击穿坑位费</text>

            <path d="M 184 212 C 330 258, 430 258, 506 218" fill="none" stroke={anatomyStep === 2 ? '#fb923c' : 'rgba(249,115,22,0.6)'} strokeWidth={anatomyStep === 2 ? 3.4 : 2.2} markerEnd="url(#arrowAmber)" className="causal-flow-line" />
            <text x="352" y="266" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="700">投放放大净亏{causalHint}</text>

            <path d="M 184 202 C 226 202, 232 202, 272 202" fill="none" stroke={anatomyStep === 2 || anatomyStep === 3 ? '#fb923c' : 'rgba(249,115,22,0.55)'} strokeWidth={anatomyStep === 2 || anatomyStep === 3 ? 3 : 2} markerEnd="url(#arrowAmber)" className="causal-flow-line" />
            <text x="228" y="191" textAnchor="middle" fill="#fdba74" fontSize="10">伴随投流</text>

            <g transform="translate(18, 34)" onClick={() => onAnatomyStep(1)} style={{ cursor: 'pointer' }}>
              <rect width="166" height="80" rx="12" fill={anatomyStep === 1 ? 'rgba(244,63,94,0.22)' : 'rgba(15,23,42,0.92)'} stroke={anatomyStep === 1 ? '#fda4af' : '#f43f5e'} strokeWidth={anatomyStep === 1 ? 2.2 : 1.3} />
              <text x="12" y="22" fill="#fda4af" fontSize="10" fontWeight="700">L3 · MktEcProductionBatch</text>
              <text x="12" y="42" fill="#f8fafc" fontSize="13" fontWeight="800">{badBatch?.batch_id || '—'}</text>
              <text x="12" y="60" fill="#cbd5e1" fontSize="10.5">{badBatch?.factory_name || '—'} · 缺陷 {badBatch?.defect_batch_qty ?? 0} 件</text>
              <text x="12" y="73" fill="#fb7185" fontSize="9.5">{String(badBatch?.qc_note || '').slice(0, 14) || '质检告警'}</text>
            </g>

            <g transform="translate(274, 34)" onClick={() => onAnatomyStep(1)} style={{ cursor: 'pointer' }}>
              <rect width="160" height="80" rx="12" fill="rgba(15,23,42,0.92)" stroke="#e11d48" strokeWidth="1.3" />
              <text x="12" y="22" fill="#fda4af" fontSize="10" fontWeight="700">L2 · MktEcRefund</text>
              <text x="12" y="42" fill="#f8fafc" fontSize="13" fontWeight="800">售后退货 &amp; 仅退款</text>
              <text x="12" y="60" fill="#cbd5e1" fontSize="10.5">在册退款单 {refunds.length} 笔</text>
              <text x="12" y="73" fill="#fb7185" fontSize="10" fontWeight="700">仅退款 ¥{fmtWan(totalRefundOnly)}万</text>
            </g>

            <g transform="translate(508, 34)" onClick={() => onAnatomyStep(1)} style={{ cursor: 'pointer' }}>
              <rect width="172" height="80" rx="12" fill="rgba(15,23,42,0.92)" stroke="#f43f5e" strokeWidth="1.4" />
              <text x="12" y="22" fill="#fda4af" fontSize="10" fontWeight="700">L1 · MktEcReturnPeriod</text>
              <text x="12" y="42" fill="#f8fafc" fontSize="13" fontWeight="800">{badRet?.sku_id || '—'} 退货飙升</text>
              <text x="12" y="60" fill="#cbd5e1" fontSize="10.5">退货额 ¥{fmtWan(Number(badRet?.return_amount ?? 0))}万</text>
              <text x="12" y="73" fill="#fb7185" fontSize="10.5" fontWeight="800">退货率 {badRet?.return_rate_pct ?? '—'}%</text>
            </g>

            <g transform="translate(18, 166)" onClick={() => onAnatomyStep(2)} style={{ cursor: 'pointer' }}>
              <rect width="166" height="80" rx="12" fill={anatomyStep === 2 ? 'rgba(249,115,22,0.2)' : 'rgba(15,23,42,0.92)'} stroke={anatomyStep === 2 ? '#fdba74' : '#f97316'} strokeWidth={anatomyStep === 2 ? 2.2 : 1.3} />
              <text x="12" y="22" fill="#fdba74" fontSize="10" fontWeight="700">L3 · MktEcAdSpend</text>
              <text x="12" y="42" fill="#f8fafc" fontSize="13" fontWeight="800">千川盲目加投</text>
              <text x="12" y="60" fill="#cbd5e1" fontSize="10.5">{heroNov?.sku_id || '—'}</text>
              <text x="12" y="73" fill="#fb923c" fontSize="10.5" fontWeight="700">单品消耗 ¥{fmtWan(heroAdSpend)}万</text>
            </g>

            <g transform="translate(274, 166)" onClick={() => onAnatomyStep(3)} style={{ cursor: 'pointer' }}>
              <rect width="160" height="80" rx="12" fill={anatomyStep === 3 ? 'rgba(192,132,252,0.2)' : 'rgba(15,23,42,0.92)'} stroke={anatomyStep === 3 ? '#e9d5ff' : '#c084fc'} strokeWidth={anatomyStep === 3 ? 2.2 : 1.3} />
              <text x="12" y="22" fill="#e9d5ff" fontSize="10" fontWeight="700">L0 · MktEcKolCampaign</text>
              <text x="12" y="42" fill="#f8fafc" fontSize="13" fontWeight="800">{badKol?.campaign_id || '—'}</text>
              <text x="12" y="60" fill="#cbd5e1" fontSize="10.5">坑位费 ¥{fmtWan(Number(badKol?.slot_fee ?? 0))}万 · 亏 ¥{fmtWan(Number(badKol?.loss_amount ?? 0))}万</text>
              <text x="12" y="73" fill="#d8b4fe" fontSize="10.5" fontWeight="800">真实 ROI {badKol?.true_roi ?? '—'}</text>
            </g>

            <g transform="translate(508, 166)">
              <rect width="172" height="80" rx="12" fill="rgba(244,63,94,0.18)" stroke="#ff2a55" strokeWidth="2" />
              <text x="12" y="22" fill="#fecdd3" fontSize="10" fontWeight="700">L0 · MktEcProfitPeriod</text>
              <text x="12" y="42" fill="#ffffff" fontSize="13" fontWeight="800">{heroNov?.sku_id || '—'} 净利黑洞</text>
              <text x="12" y="60" fill="#fecdd3" fontSize="10.5">GMV ¥{fmtWan(Number(heroNov?.gross_gmv ?? 0))}万</text>
              <text x="12" y="73" fill="#ff4d6d" fontSize="11" fontWeight="800">真实净利 {fmtSignedWan(Number(heroNov?.net_profit ?? 0))}</text>
            </g>
          </svg>
        </div>

        <div className="dmn-live-grid">
          <div className="dmn-live-card">
            <div className="dmn-live-head">
              <span className="mono-id">mkt_ec_net_profit_diagnosis</span>
              <span className="badge-critical">{netProfitVerdict?.status || '—'}</span>
            </div>
            <p>{npPrimaryLabel}</p>
          </div>
          <div className="dmn-live-card">
            <div className="dmn-live-head">
              <span className="mono-id">mkt_ec_return_root_diagnosis</span>
              <span className="badge-critical">{returnVerdict?.status || '—'}</span>
            </div>
            <p>{retPrimaryLabel}</p>
          </div>
          <div className="dmn-live-card">
            <div className="dmn-live-head">
              <span className="mono-id">mkt_ec_kol_roi_scorecard</span>
              <span className="badge-critical">
                {kolVerdict?.grade || '—'}
                {kolVerdict?.totalScore ? ` · ${kolVerdict.totalScore}分` : ''}
              </span>
            </div>
            <p>{kolGradeLabel}</p>
          </div>
        </div>
      </section>

      <section className="glass-card ach-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACH FALSIFICATION MATRIX (SDK 实时归因)</span>
            <h2>竞争性假设证伪 · 动态证据链</h2>
          </div>
          <button className="btn-primary-emerald" onClick={onNextAct}>
            进入止血调音台 →
          </button>
        </div>

        <div className="ach-contrast-bar">
          <div className="ach-side is-good">
            <span className="ach-side-tag">对照锚点 · 10月 {goodBatch?.batch_id || '—'}</span>
            <strong>+{octMarginPct}% 净利率</strong>
            <span>退货率 {heroOct?.return_rate_pct ?? '—'}% · 净利 {fmtYuan(Number(heroOct?.net_profit ?? 0))}</span>
          </div>
          <div className="ach-vs">VS</div>
          <div className="ach-side is-bad">
            <span className="ach-side-tag">异常期 · 11月 {badBatch?.batch_id || '—'}</span>
            <strong>{novMarginPct}% 净利率</strong>
            <span>退货率 {heroNov?.return_rate_pct ?? '—'}% · 净利 {fmtYuan(Number(heroNov?.net_profit ?? 0))}</span>
          </div>
        </div>

        <div className="ach-list">
          {hypotheses.map((h) => {
            const active = anatomyStep === h.step;
            const falsified = h.status === 'FALSIFIED';
            return (
              <button
                key={h.code}
                className={`ach-item ${active ? 'is-active' : ''} ${falsified ? 'is-falsified' : 'is-confirmed'}`}
                onClick={() => onAnatomyStep(h.step)}
              >
                <div className="ach-item-top">
                  <div className="ach-item-title">
                    <span className={`ach-code ${falsified ? 'code-false' : 'code-true'}`}>{h.code}</span>
                    <strong>{h.title}</strong>
                  </div>
                  <span className={`ach-badge ${falsified ? 'badge-false' : 'badge-true'}`}>{h.badge}</span>
                </div>
                <p className="ach-evidence">{h.evidence}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
