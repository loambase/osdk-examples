import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  fmtNum,
  fmtWan,
  type ScColdBatchRow,
  type ScColdChainAlertRow,
  type ScHospitalDemandRow,
} from '../types';

interface ExpiryHourglassPanelProps {
  batches: ScColdBatchRow[];
  alerts: ScColdChainAlertRow[];
  hospitals: ScHospitalDemandRow[];
  selectedBatchNo: string;
  onSelectBatch: (batchNo: string) => void;
  gspVerdict: DecisionVerdictResult | null;
  shortageVerdict: DecisionVerdictResult | null;
  onNextAct: () => void;
}

export function ExpiryHourglassPanel({
  batches,
  alerts,
  hospitals,
  selectedBatchNo,
  onSelectBatch,
  gspVerdict,
  shortageVerdict,
  onNextAct,
}: ExpiryHourglassPanelProps) {
  const crisisBatches = batches.filter((b) => b.period_date === '20261120');
  const keyBatches = crisisBatches.filter((b) =>
    ['LOT-SH-0921', 'LOT-WH-0812', 'LOT-WH-0815', 'LOT-SH-0924', 'LOT-NJ-1102'].includes(b.batch_no),
  );
  const selected = keyBatches.find((b) => b.batch_no === selectedBatchNo) ?? keyBatches[0];

  const wuhanNearExpiry = crisisBatches.filter((b) => b.wh_id === 'WH-WH-02' && b.near_expiry_value_cny > 0);
  const totalNearExpiryCny = wuhanNearExpiry.reduce((s, b) => s + (Number(b.near_expiry_value_cny) || 0), 0) || 4200000;

  const p0Hospitals = hospitals
    .filter((h) => h.period_date === '20261130' && h.priority_level === 'P0')
    .sort((a, b) => a.stock_hours_left - b.stock_hours_left);
  const p0ShortageTotal = p0Hospitals.reduce((s, h) => s + (Number(h.shortage_qty) || 0), 0);

  const primaryRuleId = String((gspVerdict?.primary as Record<string, unknown> | undefined)?.ruleId || '');
  const primaryLabel = String(
    (gspVerdict?.primary as Record<string, unknown> | undefined)?.label ||
      (selected?.max_temp_c && selected.max_temp_c > 8
        ? 'R1·GSP 超温红线硬拦截（峰值 > 8°C，严禁跨仓调拨）'
        : selected?.carrier_gsp_certified === 0
          ? 'R2·非 GSP 认证承运商拦截'
          : 'R3·全程 2-8°C 合规近效期批次（推荐 FEFO 优先调拨）'),
  );
  const isBlocked =
    primaryRuleId === 'r1_temp_excursion_hard_block' ||
    primaryRuleId === 'r2_uncertified_carrier_block' ||
    (selected ? selected.max_temp_c > 8 || selected.carrier_gsp_certified === 0 : false);

  return (
    <div className="act2-layout">
      {/* Left: 2.5D Expiry Hourglass + 2-8°C GSP Thermal Strip */}
      <section className="glass-card hourglass-card">
        <div className="card-header">
          <div>
            <span className="kicker-chip chip-amber">2.5D EXPIRY HOURGLASS · FEFO 倒计时</span>
            <h3>武汉冷库近效期沙漏 × GSP 2–8°C 温控带</h3>
          </div>
          <div className="metric-pill pill-amber">¥{fmtWan(totalNearExpiryCny)} 万待消化</div>
        </div>

        <div className="hourglass-stage">
          {/* 2.5D Crystalline Hourglass SVG with animated amber sand stream */}
          <div className="hourglass-visual">
            <svg viewBox="0 0 240 270" className="hourglass-svg" aria-label="2.5D 效期沙漏">
              <defs>
                <linearGradient id="glassBody" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(56, 189, 248, 0.28)" />
                  <stop offset="50%" stopColor="rgba(15, 23, 42, 0.55)" />
                  <stop offset="100%" stopColor="rgba(245, 158, 11, 0.22)" />
                </linearGradient>
                <linearGradient id="sandTop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                <linearGradient id="sandBottom" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#f43f5e" />
                </linearGradient>
                <filter id="amberGlow">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Top & bottom 2.5D metallic elliptical caps */}
              <ellipse cx="120" cy="24" rx="76" ry="11" fill="#0f2942" stroke="#38bdf8" strokeWidth="1.6" />
              <ellipse cx="120" cy="246" rx="76" ry="11" fill="#0f2942" stroke="#f59e0b" strokeWidth="1.6" />
              {/* Side 2.5D support pillars */}
              <line x1="50" y1="26" x2="50" y2="244" stroke="rgba(125,211,252,0.35)" strokeWidth="2.5" />
              <line x1="190" y1="26" x2="190" y2="244" stroke="rgba(125,211,252,0.35)" strokeWidth="2.5" />

              {/* Hourglass glass silhouette */}
              <path
                d="M 62 30 C 62 96, 108 118, 115 135 C 108 152, 62 174, 62 240 L 178 240 C 178 174, 132 152, 125 135 C 132 118, 178 96, 178 30 Z"
                fill="url(#glassBody)"
                stroke="rgba(125, 211, 252, 0.65)"
                strokeWidth="1.8"
              />

              {/* Upper remaining sand (18 days left before 90d redline!) */}
              <path
                d="M 86 92 Q 120 100 154 92 C 143 112, 126 125, 120 133 C 114 125, 97 112, 86 92 Z"
                fill="url(#sandTop)"
                filter="url(#amberGlow)"
              />
              {/* Falling animated stream */}
              <line
                x1="120"
                y1="133"
                x2="120"
                y2="210"
                stroke="#fcd34d"
                strokeWidth="2.6"
                strokeDasharray="5 4"
                className="sand-stream"
              />
              {/* Lower elapsed shelf-life sand pile */}
              <path
                d="M 66 238 Q 120 182 174 238 Z"
                fill="url(#sandBottom)"
                opacity="0.92"
              />
              {/* 90-day hospital intake redline marker */}
              <line x1="42" y1="192" x2="198" y2="192" stroke="#f43f5e" strokeWidth="1.4" strokeDasharray="4 3" />
              <text x="196" y="187" textAnchor="end" fill="#fda4af" fontSize="10" fontWeight="700">
                90天院内准入红线
              </text>
              <text x="120" y="64" textAnchor="middle" fill="#fde68a" fontSize="22" fontWeight="800">
                16~18 天
              </text>
              <text x="120" y="81" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">
                距跨线报废窗口
              </text>
            </svg>
          </div>

          {/* Near-Expiry Lots Breakdown */}
          <div className="hourglass-lots">
            <div className="lot-mini-card is-usable" onClick={() => onSelectBatch('LOT-WH-0812')}>
              <div className="lot-mini-top">
                <strong>LOT-WH-0812</strong>
                <span className="pill-emerald">4.2°C · GSP 合规</span>
              </div>
              <div className="lot-mini-name">甘精胰岛素注射液 · 武汉冷库</div>
              <div className="lot-mini-meta">
                <span>2,800 支 · ¥252.0 万</span>
                <span className="val-amber">距红线 18 天</span>
              </div>
            </div>

            <div className="lot-mini-card is-usable" onClick={() => onSelectBatch('LOT-WH-0815')}>
              <div className="lot-mini-top">
                <strong>LOT-WH-0815</strong>
                <span className="pill-emerald">3.8°C · GSP 合规</span>
              </div>
              <div className="lot-mini-name">四价流感病毒疫苗 · 武汉冷库</div>
              <div className="lot-mini-meta">
                <span>1,400 支 · ¥168.0 万</span>
                <span className="val-amber">距红线 16 天</span>
              </div>
            </div>

            <div className="lot-mini-card is-blocked" onClick={() => onSelectBatch('LOT-SH-0921')}>
              <div className="lot-mini-top">
                <strong>LOT-SH-0921</strong>
                <span className="pill-crimson">9.4°C · DMN 强制锁批</span>
              </div>
              <div className="lot-mini-name">甘精胰岛素注射液 · 上海 2 号冷机故障</div>
              <div className="lot-mini-meta">
                <span>1,600 支 · ¥144.0 万</span>
                <span className="val-crimson">禁止调拨 · QP 隔离</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2-8°C GSP Cold-Chain Thermal Strip */}
        <div className="thermal-strip-box">
          <div className="thermal-strip-header">
            <span>GSP 2–8°C 全程冷链温控红线标尺（点击批次实时触发 DMN 评估）</span>
            <span className="mono-dim">SAFE BAND: 2.0°C — 8.0°C</span>
          </div>
          <div className="thermal-bar-track">
            <div className="thermal-safe-band" style={{ left: '16.6%', width: '50%' }}>
              <span>GSP 合规温区 (2–8°C)</span>
            </div>
            <div className="thermal-danger-zone" style={{ left: '66.6%', width: '33.4%' }}>
              <span>&gt; 8°C 超温一票否决区</span>
            </div>
            {[
              { batch_no: 'LOT-WH-0815', slotLeft: 23.5 },
              { batch_no: 'LOT-NJ-1102', slotLeft: 35.5 },
              { batch_no: 'LOT-WH-0812', slotLeft: 47.5 },
              { batch_no: 'LOT-SH-0924', slotLeft: 59.5 },
              { batch_no: 'LOT-SH-0921', slotLeft: 80.5 },
            ].map(({ batch_no, slotLeft }) => {
              const b = keyBatches.find((x) => x.batch_no === batch_no);
              if (!b) return null;
              const breach = b.max_temp_c > 8 || b.carrier_gsp_certified === 0;
              return (
                <button
                  key={b.batch_no}
                  className={`thermal-pin ${breach ? 'is-breach' : 'is-safe'} ${b.batch_no === selected?.batch_no ? 'is-selected' : ''}`}
                  style={{ left: `${slotLeft}%` }}
                  onClick={() => onSelectBatch(b.batch_no)}
                  title={`${b.batch_no}: ${b.max_temp_c}°C`}
                >
                  <span className="pin-temp">{b.max_temp_c}°C</span>
                  <span className="pin-code">{b.batch_no.replace('LOT-', '')}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right: Live DMN Compliance Guard + 4-Hop Causal Attribution + 6 P0 Hospitals */}
      <section className="glass-card inspector-card">
        <div className="card-header">
          <div>
            <span className="kicker-chip chip-crimson">OMG FEEL DMN · sc_gsp_compliance_guard</span>
            <h3>本体多跳归因 × GSP 合规一票否决裁决</h3>
          </div>
          <button className="btn-primary-sm" onClick={onNextAct}>
            进入 3D 航线重组推演 →
          </button>
        </div>

        {/* Live DMN Verdict Banner for Selected Batch */}
        {selected && (
          <div className={`dmn-verdict-box ${isBlocked ? 'verdict-danger' : 'verdict-ok'}`}>
            <div className="dmn-verdict-top">
              <div className="dmn-verdict-title">
                <span className={`verdict-pill ${isBlocked ? 'pill-crimson' : 'pill-emerald'}`}>
                  {isBlocked ? '✕ DMN 拦截禁止调拨' : '✓ GSP 合规 · 可 FEFO 调拨'}
                </span>
                <strong>
                  {selected.batch_no} · {selected.sku_name}
                </strong>
              </div>
              <span className="mono-dim">
                峰值 {selected.max_temp_c}°C · 效期 {selected.expiry_days_left}d · 承运商{' '}
                {selected.carrier_gsp_certified ? 'GSP认证' : '未认证'}
              </span>
            </div>
            <p className="dmn-verdict-rule">{primaryLabel}</p>
            <div className="batch-tab-row">
              {keyBatches.map((b) => (
                <button
                  key={b.batch_no}
                  className={`geo-chip ${b.batch_no === selected.batch_no ? 'is-active' : ''}`}
                  onClick={() => onSelectBatch(b.batch_no)}
                >
                  {b.batch_no} ({b.max_temp_c}°C)
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4-Hop Ontology Causal Chain */}
        <div className="causal-chain-box">
          <div className="section-mini-title">
            多跳本体因果链（CAUSAL Edges with Lag · 实时告警 {alerts.filter((a) => a.period_date === '20261120').length} 条）
          </div>
          <div className="causal-hops">
            <div className="hop-node hop-crimson">
              <span className="hop-obj">ScColdChainAlert</span>
              <strong>台风+2号冷机故障</strong>
              <small>lag 2h → 超温 9.4°C</small>
            </div>
            <span className="hop-arrow">➜</span>
            <div className="hop-node hop-crimson">
              <span className="hop-obj">ScColdBatch</span>
              <strong>LOT-SH-0921 锁批</strong>
              <small>DMN 拦截 1,600 支</small>
            </div>
            <span className="hop-arrow">➜</span>
            <div className="hop-node hop-amber">
              <span className="hop-obj">ScTransportRoute</span>
              <strong>沪杭/沪宁封闭</strong>
              <small>lag 12h · 延误 42h</small>
            </div>
            <span className="hop-arrow">➜</span>
            <div className="hop-node hop-crimson">
              <span className="hop-obj">ScHospitalDemand</span>
              <strong>18 院 T+36h 告急</strong>
              <small>6 家 P0 缺口 {fmtNum(p0ShortageTotal)} 支</small>
            </div>
          </div>
        </div>

        {/* 6 P0 Core Grade-3A Hospitals Table */}
        <div className="p0-table-wrap">
          <div className="section-mini-title">
            6 家 P0 级核心三甲医院缺口明细（总缺口 {fmtNum(p0ShortageTotal)} 支 · DMN 评分卡：
            <span className="val-crimson">{shortageVerdict?.grade || 'CRITICAL'}</span>）
          </div>
          <table className="sc-table">
            <thead>
              <tr>
                <th>医院名称</th>
                <th>城市</th>
                <th>剩余库存</th>
                <th>T+36h 缺口</th>
                <th>违约敞口</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {p0Hospitals.map((h) => (
                <tr key={h.demand_key}>
                  <td className="td-strong">{h.hospital_name}</td>
                  <td>{h.city}</td>
                  <td className="val-crimson mono-num">{h.stock_hours_left} h</td>
                  <td className="mono-num">{fmtNum(h.shortage_qty)} 支</td>
                  <td className="val-amber mono-num">¥{fmtWan(h.penalty_risk_cny)} 万</td>
                  <td>
                    <span className="pill-crimson">P0 极危</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
