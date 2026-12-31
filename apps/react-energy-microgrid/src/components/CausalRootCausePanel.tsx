import type { DecisionVerdictResult } from '@loambase/osdk-react';
import {
  fmtNum,
  type EnergyBessUnitRow,
  type EnergyLoadClusterRow,
  type EnergyMeterPeriodRow,
  type EnergyPvArrayRow,
  type EnergyTariffSlotRow,
  type EnergyTransformerRow,
} from '../types';

interface CausalRootCausePanelProps {
  meterOct?: EnergyMeterPeriodRow;
  meterNov?: EnergyMeterPeriodRow;
  pvUnits: EnergyPvArrayRow[];
  transformerNov?: EnergyTransformerRow;
  slots: EnergyTariffSlotRow[];
  bessUnits: EnergyBessUnitRow[];
  loadUnits: EnergyLoadClusterRow[];
  penaltyValue: number | null;
  diagnosisVerdict: DecisionVerdictResult | null;
  onSelectEquipment: (id: string) => void;
  onNextAct: () => void;
}

export function CausalRootCausePanel({
  meterOct,
  meterNov,
  pvUnits,
  transformerNov,
  slots,
  bessUnits,
  loadUnits,
  penaltyValue,
  diagnosisVerdict,
  onSelectEquipment,
  onNextAct,
}: CausalRootCausePanelProps) {
  const bess2 = bessUnits.find((b) => b.bess_code === 'BESS-02') ?? bessUnits[0];
  const ev = loadUnits.find((l) => l.load_code === 'LOAD-EV-01') ?? loadUnits[0];
  const press = loadUnits.find((l) => l.load_code === 'LOAD-PRESS-03') ?? loadUnits[1];
  const pvMain = pvUnits[0];

  const pvClearKw = pvUnits.reduce((s, p) => s + Number(p.clear_sky_output_kw || 0), 0);
  const pvDropPct = Number(pvMain?.cloud_drop_pct ?? meterNov?.pv_drop_pct ?? 0);
  const pvAfterKw = Math.round(pvClearKw * (1 - pvDropPct / 100));
  const evSpikeKw = Number(ev?.spike_load_kw ?? meterNov?.ev_spike_load_kw ?? 0);
  const pressSpikeKw = Number(press?.spike_load_kw ?? meterNov?.press_concurrent_kw ?? 0);
  const peakKw = Number(transformerNov?.peak_load_kw ?? meterNov?.peak_demand_kw ?? 0);
  const redlineKw = Number(transformerNov?.demand_redline_kw ?? meterNov?.demand_redline_kw ?? 0);
  const overloadKw = Number(transformerNov?.overload_kw ?? Math.max(0, peakKw - redlineKw));
  const oilTemp = Number(transformerNov?.oil_temp_c ?? 0);
  const octPeakKw = Number(meterOct?.peak_demand_kw ?? 0);
  const momPct = Number(meterNov?.total_kwh_mom_pct ?? 0);
  const penaltyAmt = Number(penaltyValue ?? meterNov?.demand_penalty_cny ?? 0);
  const penaltyWan = (penaltyAmt / 10000).toFixed(2);
  const spikeSlot = slots.find((s) => s.tier === 'SPIKE');
  const valleySlot = slots.find((s) => s.tier === 'VALLEY');
  const spikePrice = spikeSlot ? Number(spikeSlot.price_cny_kwh).toFixed(2) : '—';
  const valleyPrice = valleySlot ? Number(valleySlot.price_cny_kwh).toFixed(2) : '—';
  const bess2Soc = Number(bess2?.valley_target_soc_pct ?? meterNov?.bess2_valley_soc_pct ?? 0);
  const bess2OctSoc = Number(meterOct?.bess2_valley_soc_pct ?? 0);

  const primaryRule = String(
    (diagnosisVerdict?.primary as { ruleId?: string } | undefined)?.ruleId || 'PENDING',
  );
  const verdictConfidence =
    typeof (diagnosisVerdict?.primary as { confidence?: number } | undefined)?.confidence === 'number'
      ? `${((diagnosisVerdict!.primary as { confidence: number }).confidence * 100).toFixed(1)}%`
      : diagnosisVerdict?.status || 'SDK';

  return (
    <section className="causal-panel">
      <div className="panel-card">
        <div className="panel-head-row">
          <div>
            <span className="panel-kicker">ACT 02 · ONTOLOGY MULTI-HOP CAUSAL ATTRIBUTION & ACH</span>
            <h3>电费超容罚金 +¥{penaltyWan} 万 · 本体多跳因果归因与假说证伪</h3>
          </div>
          <span className="dmn-live-pill">
            OMG FEEL · {diagnosisVerdict?.status || 'LOADING'} · {primaryRule}
          </span>
        </div>

        <div className="causal-svg-box">
          <svg viewBox="0 0 820 226" className="causal-svg" role="img" aria-label="两跳能源本体因果链">
            <defs>
              <marker id="arr-red" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#fb7185" />
              </marker>
              <marker id="arr-amber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#fbbf24" />
              </marker>
              <marker id="arr-cyan" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 Z" fill="#22d3ee" />
              </marker>
            </defs>

            <path d="M236,42 C296,42 308,92 362,96" fill="none" stroke="#fbbf24" strokeWidth="2.4" strokeDasharray="6 4" markerEnd="url(#arr-amber)" />
            <text x="298" y="34" textAnchor="middle" fill="#fde68a" fontSize="10" fontWeight="600">PV → 主变</text>

            <path d="M236,112 L362,112" fill="none" stroke="#22d3ee" strokeWidth="2.6" markerEnd="url(#arr-cyan)" />
            <text x="298" y="103" textAnchor="middle" fill="#67e8f9" fontSize="10" fontWeight="600">BESS → 削峰</text>

            <path d="M236,182 C296,182 308,132 362,128" fill="none" stroke="#fb7185" strokeWidth="2.8" markerEnd="url(#arr-red)" />
            <text x="298" y="198" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="600">负荷并发</text>

            <path d="M540,112 L614,112" fill="none" stroke="#f43f5e" strokeWidth="3.2" markerEnd="url(#arr-red)" />
            <text x="576" y="100" textAnchor="middle" fill="#fda4af" fontSize="10.5" fontWeight="700">超容罚金</text>

            <path d="M540,188 C578,188 594,154 624,148" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#arr-amber)" />
            <text x="588" y="204" textAnchor="middle" fill="#fcd34d" fontSize="10">{spikePrice}元尖峰放大</text>

            <g className="svg-node" onClick={() => onSelectEquipment(pvMain?.pv_code || 'PV-ROOF-A')}>
              <rect x="12" y="14" width="224" height="54" rx="10" fill="#1b180b" stroke="#fbbf24" strokeWidth="1.5" />
              <text x="24" y="34" fill="#fde68a" fontSize="11.5" fontWeight="700">EnergyPvArray · 屋顶光伏</text>
              <text x="24" y="53" fill="#cbd5e1" fontSize="10.5">
                骤降 -{pvDropPct}% ({fmtNum(pvClearKw)}→{fmtNum(pvAfterKw)} kW)
              </text>
            </g>

            <g className="svg-node" onClick={() => onSelectEquipment(bess2?.bess_code || 'BESS-02')}>
              <rect x="12" y="85" width="224" height="54" rx="10" fill="#091d28" stroke="#22d3ee" strokeWidth="1.8" />
              <text x="24" y="105" fill="#67e8f9" fontSize="11.5" fontWeight="700">EnergyBessUnit · {bess2?.bess_code || '—'}</text>
              <text x="24" y="124" fill="#fda4af" fontSize="10.5">
                谷电目标 {bess2Soc}% SoC · {bess2?.bms_policy_status || '—'}
              </text>
            </g>

            <g className="svg-node" onClick={() => onSelectEquipment(ev?.load_code || 'LOAD-EV-01')}>
              <rect x="12" y="156" width="224" height="54" rx="10" fill="#2a0d16" stroke="#f43f5e" strokeWidth="1.8" />
              <text x="24" y="176" fill="#fda4af" fontSize="11.5" fontWeight="700">EnergyLoadCluster · 超充+冲压</text>
              <text x="24" y="195" fill="#e2e8f0" fontSize="10.5">
                并发 {fmtNum(evSpikeKw + pressSpikeKw)} kW ({fmtNum(evSpikeKw)}+{fmtNum(pressSpikeKw)})
              </text>
            </g>

            <g className="svg-node" onClick={() => onSelectEquipment(transformerNov?.transformer_code || 'TR-MAIN-01')}>
              <rect x="364" y="78" width="176" height="68" rx="12" fill="#350c19" stroke="#f43f5e" strokeWidth="2.2" />
              <text x="376" y="100" fill="#fecdd3" fontSize="12" fontWeight="800">EnergyTransformer</text>
              <text x="376" y="119" fill="#fda4af" fontSize="11.5" fontWeight="700">
                {fmtNum(peakKw)} kW / {fmtNum(redlineKw)} 红线
              </text>
              <text x="376" y="136" fill="#cbd5e1" fontSize="10">
                油温 {oilTemp.toFixed(1)}°C · 超容 +{fmtNum(overloadKw)}kW
              </text>
            </g>

            <g>
              <rect x="374" y="166" width="166" height="44" rx="9" fill="#1e170a" stroke="#f59e0b" strokeWidth="1.3" />
              <text x="386" y="185" fill="#fcd34d" fontSize="11" fontWeight="700">EnergyTariffSlot</text>
              <text x="386" y="201" fill="#cbd5e1" fontSize="10.5">尖峰 {spikePrice} / 谷电 {valleyPrice} 元</text>
            </g>

            <g>
              <rect x="616" y="66" width="192" height="92" rx="12" fill="#2e0a15" stroke="#fb7185" strokeWidth="2.2" />
              <text x="628" y="90" fill="#ffffff" fontSize="12" fontWeight="800">EnergyMeterPeriod</text>
              <text x="628" y="113" fill="#fb7185" fontSize="16" fontWeight="800">+¥{penaltyWan} 万 需量罚金</text>
              <text x="628" y="133" fill="#cbd5e1" fontSize="10.5">
                {fmtNum(octPeakKw)} kW → {fmtNum(peakKw)} kW
              </text>
              <text x="628" y="149" fill="#94a3b8" fontSize="10">DMN 裁决：{verdictConfidence}</text>
            </g>
          </svg>
        </div>
      </div>

      <div className="ach-grid">
        <div className="ach-card is-falsified">
          <div className="ach-badge badge-strike">✕ 已证伪直觉假说 · E4</div>
          <h4>假说：订单暴涨导致园区用电量激增</h4>
          <p>
            对比 <code>{meterOct?.period_month || '上月'}</code> 与 <code>{meterNov?.period_month || '本月'}</code> 关口表核算：总用电量环比{' '}
            <b>{momPct >= 0 ? `+${momPct}` : momPct}%</b>，绝非超容罚金 +¥{penaltyWan} 万的主要原因。
          </p>
        </div>

        <div className="ach-card is-root" onClick={() => onSelectEquipment(bess2?.bess_code || 'BESS-02')}>
          <div className="ach-badge badge-red">● 根因 ① · 储能欠充</div>
          <h4>{bess2?.bess_code || 'BESS'} 谷电欠充 ({bess2Soc}%) × 光伏骤降</h4>
          <p>
            谷段（{valleyPrice}元）仅充至 <b>{bess2Soc}% SoC</b>（上月基线 {bess2OctSoc}%），叠加屋顶光伏骤降 -{pvDropPct}%，难以削减主变尖峰负荷。
          </p>
        </div>

        <div className="ach-card is-root-amber" onClick={() => onSelectEquipment(ev?.load_code || 'LOAD-EV-01')}>
          <div className="ach-badge badge-amber">● 根因 ② · 并发毛刺</div>
          <h4>超充桩 + 冲压线尖峰并发</h4>
          <p>
            超充站（<b>{fmtNum(evSpikeKw)} kW</b>）与冲压线（<b>{fmtNum(pressSpikeKw)} kW</b>）同步启动，合计拉高主变至 <b>{fmtNum(peakKw)} kW</b> 触发需量红线计费。
          </p>
        </div>
      </div>

      <div className="act2-action-bar">
        <div className="act2-summary">
          <span>因果推演结论：</span>
          <strong>
            通过修复 {bess2?.bess_code || '储能'} 谷充 + 平段补电 + 超充限功与冲压移峰，可在保持产能前提下消除超容罚金 ¥{penaltyWan} 万。
          </strong>
        </div>
        <button type="button" className="primary-cta" onClick={onNextAct}>
          进入 24h 分时电价冲浪棋盘 →
        </button>
      </div>
    </section>
  );
}
