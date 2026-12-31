import { useEffect, useMemo, useRef } from 'react';
import {
  fmtSignedWan,
  fmtWan,
  fmtYuan,
  type BaselineAggregate,
  type BleedStreamKey,
  type MktEcAdSpendRow,
  type MktEcKolCampaignRow,
  type MktEcProductionBatchRow,
  type MktEcRefundRow,
  type MktEcReturnPeriodRow,
} from '../types';

interface MarginBleedSankeyProps {
  base: BaselineAggregate;
  selectedStream: BleedStreamKey | null;
  onSelectStream: (stream: BleedStreamKey | null) => void;
  batches: MktEcProductionBatchRow[];
  refunds: MktEcRefundRow[];
  adSpends: MktEcAdSpendRow[];
  kols: MktEcKolCampaignRow[];
  returns: MktEcReturnPeriodRow[];
  onDrillToAnatomy: () => void;
}

interface StreamDef {
  key: BleedStreamKey | 'cogs' | 'net';
  label: string;
  sublabel: string;
  amount: number;
  color: string;
  glow: string;
  clickable: boolean;
  targetY: number;
  thickness: number;
}

interface Particle {
  streamIdx: number;
  t: number;
  speed: number;
  offset: number;
  radius: number;
  alpha: number;
}

function cubicPoint(
  t: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
): [number, number] {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  const x = uuu * x0 + 3 * uu * t * x1 + 3 * u * tt * x2 + ttt * x3;
  const y = uuu * y0 + 3 * uu * t * y1 + 3 * u * tt * y2 + ttt * y3;
  return [x, y];
}

export function MarginBleedSankey({
  base,
  selectedStream,
  onSelectStream,
  batches,
  refunds,
  adSpends,
  kols,
  returns,
  onDrillToAnatomy,
}: MarginBleedSankeyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  const streams = useMemo<StreamDef[]>(() => {
    const gmv = Math.max(1, base.grossGmv);
    const scaleH = (amt: number, minH: number, maxH: number) =>
      Math.max(minH, Math.min(maxH, (Math.abs(amt) / gmv) * 145));

    return [
      {
        key: 'return',
        label: '偏码高退货逆流',
        sublabel: 'BATCH-202611-B / FAC02',
        amount: base.normalReturnAmt,
        color: '#f43f5e',
        glow: 'rgba(244, 63, 94, 0.55)',
        clickable: true,
        targetY: 56,
        thickness: scaleH(base.normalReturnAmt, 26, 62),
      },
      {
        key: 'refund_only',
        label: '仅退款黑洞',
        sublabel: '极速快递压损 · 货财两空',
        amount: base.refundOnlyAmt,
        color: '#e11d48',
        glow: 'rgba(225, 29, 72, 0.65)',
        clickable: true,
        targetY: 132,
        thickness: scaleH(base.refundOnlyAmt, 16, 30),
      },
      {
        key: 'ad',
        label: '千川盲投抽水口',
        sublabel: '按前端 GMV 竞价加投',
        amount: base.totalAdSpend,
        color: '#f97316',
        glow: 'rgba(249, 115, 22, 0.55)',
        clickable: true,
        targetY: 202,
        thickness: scaleH(base.totalAdSpend, 22, 42),
      },
      {
        key: 'kol',
        label: '达人高坑位费',
        sublabel: 'KOL-LIVE-1108 / CAMP-1101',
        amount: base.totalKolSlotFee,
        color: '#c084fc',
        glow: 'rgba(192, 132, 252, 0.5)',
        clickable: true,
        targetY: 270,
        thickness: scaleH(base.totalKolSlotFee, 18, 34),
      },
      {
        key: 'cogs',
        label: '货品履约与平台成本',
        sublabel: '成本+运费险+基础佣金',
        amount: base.cogsAndFulfillment,
        color: '#64748b',
        glow: 'rgba(100, 116, 139, 0.35)',
        clickable: false,
        targetY: 334,
        thickness: scaleH(base.cogsAndFulfillment, 22, 46),
      },
      {
        key: 'net',
        label: base.netProfit < 0 ? '净利河床倒灌失血' : '真实净利沉淀',
        sublabel: base.netProfit < 0 ? '现金流倒流红警' : '正向盈利沉淀',
        amount: base.netProfit,
        color: base.netProfit < 0 ? '#ff2a55' : '#10b981',
        glow: base.netProfit < 0 ? 'rgba(255, 42, 85, 0.7)' : 'rgba(16, 185, 129, 0.6)',
        clickable: false,
        targetY: 400,
        thickness: scaleH(Math.abs(base.netProfit), 20, 36),
      },
    ];
  }, [base]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 446;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    if (particlesRef.current.length === 0) {
      const list: Particle[] = [];
      for (let sIdx = 0; sIdx < 6; sIdx++) {
        const count = sIdx === 0 ? 34 : sIdx === 5 ? 24 : 20;
        for (let i = 0; i < count; i++) {
          list.push({
            streamIdx: sIdx,
            t: Math.random(),
            speed: 0.0032 + Math.random() * 0.0034,
            offset: (Math.random() - 0.5) * 0.78,
            radius: 1.7 + Math.random() * 1.9,
            alpha: 0.55 + Math.random() * 0.45,
          });
        }
      }
      particlesRef.current = list;
    }

    let rafId = 0;
    let tick = 0;

    const render = () => {
      tick += 0.025;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      // Subtle dark telemetry grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 80; gx < W; gx += 80) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, H - 14);
        ctx.stroke();
      }
      for (let gy = 56; gy < H; gy += 64) {
        ctx.beginPath();
        ctx.moveTo(16, gy);
        ctx.lineTo(W - 16, gy);
        ctx.stroke();
      }

      const srcX = 112;
      const dstX = 566;
      const totalThick = streams.reduce((s, d) => s + d.thickness, 0);
      let cursorY = Math.max(40, (H - totalThick) / 2);

      // Left GMV Golden Trunk Pillar
      const trunkTop = cursorY - 10;
      const trunkH = totalThick + 20;
      const trunkGrad = ctx.createLinearGradient(22, trunkTop, 112, trunkTop + trunkH);
      trunkGrad.addColorStop(0, '#f59e0b');
      trunkGrad.addColorStop(0.5, '#fbbf24');
      trunkGrad.addColorStop(1, '#d97706');
      ctx.save();
      ctx.shadowColor = 'rgba(251, 191, 36, 0.45)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.roundRect(18, trunkTop, 94, trunkH, 12);
      ctx.fill();
      ctx.restore();

      // Trunk labels
      ctx.fillStyle = '#090d14';
      ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('大促总 GMV', 65, trunkTop + trunkH / 2 - 22);
      ctx.font = '800 21px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(`¥${fmtWan(base.grossGmv)}万`, 65, trunkTop + trunkH / 2 + 5);
      ctx.font = '700 11px -apple-system, "PingFang SC", sans-serif';
      ctx.fillStyle = '#451a03';
      ctx.fillText(`环比 +${base.gmvGrowthPct.toFixed(0)}%`, 65, trunkTop + trunkH / 2 + 27);

      // Compute anchor Y on left trunk for each stream
      const anchors: Array<{ sy: number; ey: number; h: number }> = [];
      for (const st of streams) {
        const sy = cursorY + st.thickness / 2;
        anchors.push({ sy, ey: st.targetY, h: st.thickness });
        cursorY += st.thickness;
      }

      // Draw ribbons
      streams.forEach((st, idx) => {
        const a = anchors[idx]!;
        const isSelected = selectedStream === st.key;
        const dimmed = selectedStream !== null && !isSelected && st.key !== 'net';
        const c1x = srcX + (dstX - srcX) * 0.44;
        const c2x = srcX + (dstX - srcX) * 0.58;

        ctx.save();
        const grad = ctx.createLinearGradient(srcX, a.sy, dstX, a.ey);
        grad.addColorStop(0, dimmed ? 'rgba(251, 191, 36, 0.14)' : 'rgba(251, 191, 36, 0.42)');
        grad.addColorStop(0.45, dimmed ? 'rgba(148, 163, 184, 0.12)' : st.glow);
        grad.addColorStop(1, dimmed ? 'rgba(148, 163, 184, 0.16)' : st.color);

        ctx.strokeStyle = grad;
        ctx.lineWidth = isSelected ? a.h + 4 : a.h;
        ctx.lineCap = 'butt';
        ctx.globalAlpha = dimmed ? 0.35 : isSelected ? 0.92 : 0.62;
        if (isSelected || st.key === 'net') {
          ctx.shadowColor = st.glow;
          ctx.shadowBlur = isSelected ? 20 : 14;
        }
        ctx.beginPath();
        ctx.moveTo(srcX, a.sy);
        ctx.bezierCurveTo(c1x, a.sy, c2x, a.ey, dstX, a.ey);
        ctx.stroke();

        // Highlight center core line
        ctx.globalAlpha = dimmed ? 0.15 : 0.8;
        ctx.strokeStyle = isSelected ? '#ffffff' : st.color;
        ctx.lineWidth = isSelected ? 2.4 : 1.2;
        if (st.key === 'net' && base.netProfit < 0) {
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = tick * 18;
        }
        ctx.beginPath();
        ctx.moveTo(srcX, a.sy);
        ctx.bezierCurveTo(c1x, a.sy, c2x, a.ey, dstX, a.ey);
        ctx.stroke();
        ctx.restore();

        // Right destination node pill
        const pillH = Math.max(40, a.h + 10);
        const pillY = a.ey - pillH / 2;
        ctx.save();
        ctx.fillStyle = isSelected ? 'rgba(244, 63, 94, 0.24)' : 'rgba(12, 18, 28, 0.92)';
        ctx.strokeStyle = isSelected ? '#fda4af' : st.color;
        ctx.lineWidth = isSelected ? 2 : 1.2;
        if (isSelected || (st.key === 'net' && base.netProfit < 0)) {
          ctx.shadowColor = st.glow;
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.roundRect(dstX, pillY, 178, pillH, 9);
        ctx.fill();
        ctx.stroke();

        // Color bar on left of pill
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.roundRect(dstX + 1, pillY + 1, 5, pillH - 2, [8, 0, 0, 8]);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(st.label, dstX + 14, a.ey - 4);

        ctx.fillStyle = st.key === 'net' && base.netProfit < 0 ? '#fda4af' : '#94a3b8';
        ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
        const pct = ((Math.abs(st.amount) / Math.max(1, base.grossGmv)) * 100).toFixed(1);
        const valText =
          st.key === 'net'
            ? `${fmtSignedWan(st.amount)} (${base.netProfit < 0 ? '倒灌' : '净利'})`
            : `-¥${fmtWan(st.amount)}万 (${pct}%)`;
        ctx.fillText(valText, dstX + 14, a.ey + 13);
        ctx.restore();
      });

      // Animate flowing particles along Bezier curves
      for (const p of particlesRef.current) {
        const st = streams[p.streamIdx];
        const a = anchors[p.streamIdx];
        if (!st || !a) continue;

        const isNetBleed = st.key === 'net' && base.netProfit < 0;
        const speedBoost = selectedStream === st.key ? 1.65 : 1;
        if (isNetBleed) {
          p.t -= p.speed * speedBoost * 1.15; // Reverse backflow eddies!
          if (p.t < 0) p.t += 1;
        } else {
          p.t += p.speed * speedBoost;
          if (p.t > 1) p.t -= 1;
        }

        const c1x = srcX + (dstX - srcX) * 0.44;
        const c2x = srcX + (dstX - srcX) * 0.58;
        const [px, pyBase] = cubicPoint(p.t, srcX, a.sy, c1x, a.sy, c2x, a.ey, dstX, a.ey);
        const py = pyBase + p.offset * a.h * 0.42;

        const dimmed = selectedStream !== null && selectedStream !== st.key && st.key !== 'net';
        ctx.save();
        ctx.globalAlpha = dimmed ? 0.16 : p.alpha;
        ctx.fillStyle = p.t < 0.24 && !isNetBleed ? '#fde68a' : st.color;
        ctx.shadowColor = st.color;
        ctx.shadowBlur = selectedStream === st.key ? 10 : 6;
        ctx.beginPath();
        ctx.arc(px, py, selectedStream === st.key ? p.radius * 1.25 : p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pulse beacon on net profit negative node
      if (base.netProfit < 0) {
        const pulseR = 6 + ((Math.sin(tick * 2.6) + 1) / 2) * 8;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 42, 85, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dstX + 165, 400, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ff2a55';
        ctx.beginPath();
        ctx.arc(dstX + 165, 400, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [base, selectedStream, streams]);

  // Live ontology records for selected bleed stream
  const badBatches = useMemo(
    () => batches.filter((b) => Number(b.defect_batch_qty) >= 500).slice(0, 3),
    [batches],
  );
  const refundOnlyRows = useMemo(
    () => refunds.filter((r) => Number(r.refund_only_amount) > 0).slice(0, 3),
    [refunds],
  );
  const novAdRows = useMemo(
    () =>
      adSpends
        .filter((a) => a.ad_date?.startsWith('202611'))
        .sort((x, y) => Number(y.ad_spend) - Number(x.ad_spend))
        .slice(0, 3),
    [adSpends],
  );
  const losingKols = useMemo(
    () =>
      kols
        .filter((k) => k.period_date === '20261130' && Number(k.net_profit) < 0)
        .sort((x, y) => Number(x.net_profit) - Number(y.net_profit))
        .slice(0, 3),
    [kols],
  );
  const highReturnRows = useMemo(
    () =>
      returns
        .filter((r) => r.period_date === '20261130' && Number(r.return_rate_pct) >= 50)
        .slice(0, 3),
    [returns],
  );

  const activeKey: BleedStreamKey = selectedStream ?? 'return';

  return (
    <section className="glass-card sankey-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">ACT 01 · MARGIN BLEED SANKEY STREAM</span>
          <h2>动态失血桑基河流 · 大促 GMV 暴涨却净利倒灌</h2>
        </div>
        <div className="stream-pill-group" role="tablist" aria-label="失血支流穿透切换">
          {(
            [
              { k: 'return', lbl: '偏码退货', tone: 'crimson' },
              { k: 'refund_only', lbl: '仅退款黑洞', tone: 'rose' },
              { k: 'ad', lbl: '千川盲投', tone: 'amber' },
              { k: 'kol', lbl: '达人坑位费', tone: 'violet' },
            ] as const
          ).map((item) => (
            <button
              key={item.k}
              className={`stream-pill tone-${item.tone} ${activeKey === item.k ? 'is-active' : ''}`}
              onClick={() => onSelectStream(selectedStream === item.k ? null : item.k)}
            >
              {item.lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="sankey-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="sankey-canvas"
          aria-label="电商大促利润失血动态粒子桑基图"
        />
      </div>

      <div className="drill-panel">
        <div className="drill-head">
          <div className="drill-title-group">
            <span className="drill-badge">实时本体下钻</span>
            <strong>
              {activeKey === 'return' && 'MktEcProductionBatch · 偏码瑕疵生产批次（高退货主因）'}
              {activeKey === 'refund_only' && 'MktEcRefund · 破损快递「仅退款」货财两空纯损'}
              {activeKey === 'ad' && 'MktEcAdSpend · 千川按前端 GMV 盲目加投明细'}
              {activeKey === 'kol' && 'MktEcKolCampaign · 高坑位费亏损达人专场'}
            </strong>
          </div>
          <button className="btn-ghost-emerald" onClick={onDrillToAnatomy}>
            进入多跳因果解剖 →
          </button>
        </div>

        <div className="drill-rows">
          {activeKey === 'return' &&
            (badBatches.length > 0 ? badBatches : highReturnRows).map((row) => {
              if ('defect_batch_qty' in row) {
                return (
                  <div key={row.batch_id} className="drill-item">
                    <div>
                      <span className="mono-id">{row.batch_id}</span>
                      <span className="drill-sub">{row.factory_name}</span>
                    </div>
                    <div className="drill-note">{row.qc_note}</div>
                    <strong className="val-crimson">缺陷 {row.defect_batch_qty.toLocaleString()} 件</strong>
                  </div>
                );
              }
              return (
                <div key={row.return_key} className="drill-item">
                  <div>
                    <span className="mono-id">{row.batch_id}</span>
                    <span className="drill-sub">{row.sku_id}</span>
                  </div>
                  <div className="drill-note">{row.top_reason}</div>
                  <strong className="val-crimson">退货率 {row.return_rate_pct}%</strong>
                </div>
              );
            })}

          {activeKey === 'refund_only' &&
            refundOnlyRows.map((r) => (
              <div key={r.refund_id} className="drill-item">
                <div>
                  <span className="mono-id">{r.refund_id}</span>
                  <span className="drill-sub">{r.sku_id} · {r.carrier_name}</span>
                </div>
                <div className="drill-note">{r.return_reason}</div>
                <strong className="val-crimson">仅退款 {fmtYuan(r.refund_only_amount)}</strong>
              </div>
            ))}

          {activeKey === 'ad' &&
            novAdRows.map((a) => (
              <div key={a.ad_id} className="drill-item">
                <div>
                  <span className="mono-id">{a.ad_id}</span>
                  <span className="drill-sub">SKU {a.sku_id} · 关联 {a.campaign_id}</span>
                </div>
                <div className="drill-note">双11期间按前端 GMV 竞价持续加仓</div>
                <strong className="val-amber">消耗 {fmtYuan(a.ad_spend)}</strong>
              </div>
            ))}

          {activeKey === 'kol' &&
            losingKols.map((k) => (
              <div key={k.campaign_id} className="drill-item">
                <div>
                  <span className="mono-id">{k.campaign_id}</span>
                  <span className="drill-sub">{k.kol_name}</span>
                </div>
                <div className="drill-note">
                  坑位费 {fmtYuan(k.slot_fee)} · 退货 {fmtYuan(k.refund_amount)} · 真实 ROI{' '}
                  <span className="val-crimson">{k.true_roi}</span>
                </div>
                <strong className="val-crimson">净亏 {fmtYuan(k.net_profit)}</strong>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
