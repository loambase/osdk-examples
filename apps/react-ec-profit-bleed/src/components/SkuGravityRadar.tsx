import { useMemo } from 'react';
import { fmtSignedWan, fmtWan, fmtYuan, type MktEcProfitPeriodRow } from '../types';

interface SkuGravityRadarProps {
  novProfits: MktEcProfitPeriodRow[];
  octProfits: MktEcProfitPeriodRow[];
  selectedSkuId: string;
  onSelectSku: (skuId: string) => void;
  onInspectAnatomy: () => void;
}

export function SkuGravityRadar({
  novProfits,
  octProfits,
  selectedSkuId,
  onSelectSku,
  onInspectAnatomy,
}: SkuGravityRadarProps) {
  const points = useMemo(() => {
    const maxGmv = Math.max(520000, ...novProfits.map((p) => (Number(p.gross_gmv) || 0) * 1.12));
    return novProfits.map((row) => {
      const gmv = Number(row.gross_gmv) || 0;
      const net = Number(row.net_profit) || 0;
      const refund = Number(row.refund_amount) || 0;
      const marginPct = gmv > 0 ? (net / gmv) * 100 : 0;
      // SVG plot box: x in [56, 444], y in [34, 316] (y=0% line at 182)
      const x = 56 + (gmv / maxGmv) * 384;
      const clampedMargin = Math.max(-38, Math.min(44, marginPct));
      const y = 182 - (clampedMargin / 44) * 140;
      const r = Math.max(10, Math.min(28, 9 + Math.sqrt(refund / 10000) * 3.4));
      const isFake = net < 0;
      return {
        row,
        gmv,
        net,
        refund,
        marginPct,
        x,
        y,
        r,
        isFake,
        isHero: row.sku_id === 'SKU-COAT-901',
      };
    });
  }, [novProfits]);

  const activePoint =
    points.find((p) => p.row.sku_id === selectedSkuId) ??
    points.find((p) => p.isHero) ??
    points[0] ??
    null;

  const octRef = useMemo(
    () => (activePoint ? octProfits.find((o) => o.sku_id === activePoint.row.sku_id) ?? null : null),
    [activePoint, octProfits],
  );

  return (
    <section className="glass-card radar-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">SKU GRAVITY 4-QUADRANT RADAR</span>
          <h2>SKU 引力四象限雷达 · 捕获伪爆款黑洞</h2>
        </div>
        <span className="pill-danger-glow">3 款伪爆款失血</span>
      </div>

      <div className="radar-svg-wrap">
        <svg viewBox="0 0 476 346" className="radar-svg" role="img" aria-label="SKU GMV与真实净利率四象限雷达图">
          <defs>
            <radialGradient id="blackholeGrad" cx="76%" cy="76%" r="48%">
              <stop offset="0%" stopColor="rgba(244, 63, 94, 0.34)" />
              <stop offset="55%" stopColor="rgba(244, 63, 94, 0.09)" />
              <stop offset="100%" stopColor="rgba(244, 63, 94, 0)" />
            </radialGradient>
            <radialGradient id="healthyGrad" cx="25%" cy="22%" r="45%">
              <stop offset="0%" stopColor="rgba(16, 185, 129, 0.22)" />
              <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
            </radialGradient>
          </defs>

          {/* Quadrant backgrounds */}
          <rect x="52" y="24" width="398" height="158" rx="8" fill="url(#healthyGrad)" />
          <rect x="52" y="182" width="398" height="134" rx="8" fill="url(#blackholeGrad)" />

          {/* Gravity distortion rings in bottom-right fake-bestseller zone */}
          {[34, 62, 92, 124].map((rad) => (
            <circle
              key={rad}
              cx="362"
              cy="264"
              r={rad}
              fill="none"
              stroke="rgba(244, 63, 94, 0.16)"
              strokeDasharray="4 4"
            />
          ))}

          {/* Grid lines */}
          {[80, 130, 232, 282].map((gy) => (
            <line key={gy} x1="52" y1={gy} x2="450" y2={gy} stroke="rgba(148,163,184,0.1)" />
          ))}
          {[152, 252, 352].map((gx) => (
            <line key={gx} x1={gx} y1="24" x2={gx} y2="316" stroke="rgba(148,163,184,0.1)" />
          ))}

          {/* Vertical GMV median line */}
          <line
            x1="210"
            y1="24"
            x2="210"
            y2="316"
            stroke="rgba(251, 191, 36, 0.28)"
            strokeDasharray="5 4"
          />

          {/* Horizontal 0% Profit Redline */}
          <line x1="52" y1="182" x2="450" y2="182" stroke="#f43f5e" strokeWidth="1.6" strokeDasharray="6 4" />
          <text x="446" y="175" textAnchor="end" fill="#fda4af" fontSize="10.5" fontWeight="700">
            0% 净利生死线
          </text>

          {/* Quadrant labels */}
          <text x="62" y="39" fill="#34d399" fontSize="11" fontWeight="700">
            高毛利稳健款
          </text>
          <text x="440" y="39" textAnchor="end" fill="#6ee7b7" fontSize="11" fontWeight="700">
            真爆款现金牛 ★
          </text>
          <text x="62" y="308" fill="#64748b" fontSize="10.5" fontWeight="600">
            长尾滞销清仓区
          </text>
          <text x="440" y="200" textAnchor="end" fill="#fb7185" fontSize="11" fontWeight="800">
            虚假爆款失血黑洞 ⚠
          </text>

          {/* Axis labels */}
          <text x="46" y="46" textAnchor="end" fill="#94a3b8" fontSize="10">+40%</text>
          <text x="46" y="114" textAnchor="end" fill="#94a3b8" fontSize="10">+20%</text>
          <text x="46" y="186" textAnchor="end" fill="#fda4af" fontSize="10" fontWeight="700">0%</text>
          <text x="46" y="250" textAnchor="end" fill="#94a3b8" fontSize="10">-20%</text>
          <text x="46" y="310" textAnchor="end" fill="#94a3b8" fontSize="10">-38%</text>

          <text x="56" y="334" fill="#94a3b8" fontSize="10">¥0</text>
          <text x="200" y="334" textAnchor="middle" fill="#94a3b8" fontSize="10">¥20万</text>
          <text x="342" y="334" textAnchor="middle" fill="#94a3b8" fontSize="10">¥40万</text>
          <text x="448" y="334" textAnchor="end" fill="#fbbf24" fontSize="10.5" fontWeight="700">
            大促 GMV →
          </text>

          {/* SKU Bubbles */}
          {points.map((pt) => {
            const selected = activePoint?.row.sku_id === pt.row.sku_id;
            const fill = pt.isFake ? 'rgba(244, 63, 94, 0.78)' : 'rgba(16, 185, 129, 0.76)';
            const stroke = selected ? '#ffffff' : pt.isFake ? '#fda4af' : '#6ee7b7';
            // Explicit collision-free label placement per SKU
            let labelX = pt.x;
            let labelY = pt.y - pt.r - 8;
            let labelAnchor: 'start' | 'middle' | 'end' = 'middle';
            if (pt.row.sku_id === 'SKU-B02') {
              labelX = pt.x - pt.r - 7;
              labelY = pt.y + 8;
              labelAnchor = 'end';
            } else if (pt.row.sku_id === 'SKU-C03') {
              labelX = pt.x + pt.r + 7;
              labelY = pt.y + 2;
              labelAnchor = 'start';
            } else if (pt.row.sku_id === 'SKU-COAT-01') {
              labelX = pt.x;
              labelY = pt.y + pt.r + 15;
              labelAnchor = 'middle';
            } else if (pt.row.sku_id === 'SKU-A01') {
              labelX = pt.x + 8;
              labelY = pt.y - pt.r - 9;
              labelAnchor = 'middle';
            } else if (pt.isHero) {
              labelX = pt.x - pt.r - 12;
              labelY = pt.y - 4;
              labelAnchor = 'end';
            }

            return (
              <g
                key={pt.row.profit_key}
                className="radar-bubble-group"
                onClick={() => onSelectSku(pt.row.sku_id)}
                style={{ cursor: 'pointer' }}
              >
                {pt.isHero && (
                  <>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.r + 12}
                      fill="none"
                      stroke="#ff2a55"
                      strokeWidth="1.5"
                      className="pulse-ring"
                    />
                    <line x1={pt.x - pt.r - 16} y1={pt.y} x2={pt.x - pt.r - 4} y2={pt.y} stroke="#fda4af" strokeWidth="1.4" />
                    <line x1={pt.x + pt.r + 4} y1={pt.y} x2={pt.x + pt.r + 16} y2={pt.y} stroke="#fda4af" strokeWidth="1.4" />
                  </>
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.r}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={selected ? 2.5 : 1.5}
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={labelAnchor}
                  fill={pt.isFake ? '#fecdd3' : '#a7f3d0'}
                  fontSize={pt.isHero ? '12' : '10.5'}
                  fontWeight={pt.isHero || selected ? '800' : '600'}
                >
                  {pt.row.sku_id} {pt.isHero ? '★主失血源' : ''}
                </text>
                <text
                  x={pt.x}
                  y={pt.y + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={pt.isHero ? '11' : '9.5'}
                  fontWeight="700"
                >
                  {pt.marginPct >= 0 ? `+${pt.marginPct.toFixed(0)}%` : `${pt.marginPct.toFixed(0)}%`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint && (
        <div className={`sku-spotlight ${activePoint.isFake ? 'is-danger' : 'is-healthy'}`}>
          <div className="sku-spot-head">
            <div>
              <span className="mono-id">{activePoint.row.sku_id}</span>
              <h3>{activePoint.row.sku_name}</h3>
            </div>
            <span className={activePoint.isFake ? 'tag-fake' : 'tag-healthy'}>
              {activePoint.row.is_fake_bestseller}
            </span>
          </div>

          <div className="sku-spot-grid">
            <div>
              <span>11月 GMV</span>
              <strong className="val-gold">¥{fmtWan(activePoint.gmv)}万</strong>
            </div>
            <div>
              <span>退货率</span>
              <strong className={activePoint.row.return_rate_pct >= 45 ? 'val-crimson' : 'val-emerald'}>
                {activePoint.row.return_rate_pct}%
              </strong>
            </div>
            <div>
              <span>千川投流</span>
              <strong className="val-amber">¥{fmtWan(activePoint.row.ad_spend)}万</strong>
            </div>
            <div>
              <span>真实净利</span>
              <strong className={activePoint.net < 0 ? 'val-crimson' : 'val-emerald'}>
                {fmtSignedWan(activePoint.net)}
              </strong>
            </div>
          </div>

          {octRef && (
            <div className="sku-oct-compare">
              <span>
                10月对照基线（合格批次）：退货率 <b>{octRef.return_rate_pct}%</b> · 净利{' '}
                <b className="val-emerald">{fmtYuan(octRef.net_profit)}</b>（+
                {((octRef.net_profit / Math.max(1, octRef.gross_gmv)) * 100).toFixed(1)}%）
              </span>
              <button className="btn-inline-action" onClick={onInspectAnatomy}>
                ACH 证伪解剖 →
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
