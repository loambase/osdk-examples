import {
  fmtNum,
  fmtWanCny,
  type DispatchParams,
  type EnergyDispatchOrderRow,
  type MicrogridSimResult,
} from '../types';

interface DispatchClosurePanelProps {
  sim: MicrogridSimResult;
  params: DispatchParams;
  orders: EnergyDispatchOrderRow[];
  submitting: boolean;
  stagedMessage: string;
  onStagePlan: () => void;
  onBackToStart: () => void;
}

export function DispatchClosurePanel({
  sim,
  params,
  orders,
  submitting,
  stagedMessage,
  onStagePlan,
  onBackToStart,
}: DispatchClosurePanelProps) {
  return (
    <section className="closure-layout">
      <div className="closure-hero panel-card">
        <div className="panel-head-row">
          <div>
            <span className="panel-kicker">ACT 04 · CONTROLLED EMS EXECUTION & T+24H METER VERIFICATION</span>
            <h3>Plan B 受控调度组合下发 · T+24h 电表回流验真闭环</h3>
          </div>
          <div className="closure-cta-group">
            <button type="button" className="primary-cta" disabled={submitting} onClick={onStagePlan}>
              {submitting ? '预演中...' : '🛡 一键预演并暂存 3 条 EMS 调度指令'}
            </button>
            <button type="button" className="secondary-cta" onClick={onBackToStart}>
              ↺ 返回 2.5D 能源积木沙盘
            </button>
          </div>
        </div>

        {stagedMessage && <div className="staged-toast is-wide">{stagedMessage}</div>}

        <div className="contrast-grid">
          <div className="contrast-card is-before">
            <span className="cc-tag">BEFORE · 14:00 云团冲击未干预</span>
            <div className="cc-metrics">
              <div><span>主变峰值需量</span><strong className="val-crimson">4,860 kW</strong></div>
              <div><span>全月需量罚金</span><strong className="val-crimson">+¥48,000</strong></div>
              <div><span>BESS-02 谷电 SoC</span><strong className="val-amber">58% (欠充)</strong></div>
              <div><span>DMN 安全裁决</span><strong className="badge-critical">CRITICAL</strong></div>
            </div>
          </div>

          <div className="contrast-arrow">→</div>

          <div className="contrast-card is-after">
            <span className="cc-tag">AFTER · PLAN B 受控冲浪策略</span>
            <div className="cc-metrics">
              <div><span>主变峰值需量</span><strong className="val-emerald">{fmtNum(sim.peakDemandKw)} kW</strong></div>
              <div><span>月度综合降本</span><strong className="val-emerald">¥{fmtNum(sim.monthlySavingCny)}/月</strong></div>
              <div><span>储能最低液位</span><strong className="val-cyan">{sim.minBess2SocPct.toFixed(1)}% (安全窗)</strong></div>
              <div><span>产线日产能损失</span><strong className="val-emerald">0.0% · DMN 全绿</strong></div>
            </div>
          </div>
        </div>

        <div className="action-bundle-grid">
          <div className="ab-item">
            <span className="ab-num">01</span>
            <div>
              <strong>EnergyDispatchOrder · EMS 24h 储能策略单</strong>
              <p>重写 BESS-02 谷充目标至 {params.bess2ValleySocPct}% SoC，并在 12:00 平段补电 +{params.bessFlatChargeKw} kW。</p>
            </div>
            <span className="ab-type">CREATE_OBJECT</span>
          </div>
          <div className="ab-item">
            <span className="ab-num">02</span>
            <div>
              <strong>EnergyLoadCluster · EV 超充桩尖峰柔性限功</strong>
              <p>14:00–16:00 对 LOAD-EV-01 下发 {params.evThrottlePct}% 功率软限，17:00 平段自动恢复满充。</p>
            </div>
            <span className="ab-type">UPDATE_FIELD</span>
          </div>
          <div className="ab-item">
            <span className="ab-num">03</span>
            <div>
              <strong>EnergyLoadCluster · 3号冲压线微移峰协同</strong>
              <p>将 LOAD-PRESS-03 高峰换模微移 {params.pressShiftMin} 分钟错开云团低谷，日产量 100% 零损失。</p>
            </div>
            <span className="ab-type">UPDATE_FIELD</span>
          </div>
        </div>
      </div>

      {/* Live Ontology Table of EnergyDispatchOrder */}
      <div className="panel-card orders-card">
        <div className="panel-head-row">
          <div>
            <span className="panel-kicker">LIVE ONTOLOGY TABLE · EnergyDispatchOrder ({orders.length} 条记录)</span>
            <h3>EMS 调度工单闭环与 /inbox 审批回流台账</h3>
          </div>
          <span className="verify-chip">✓ T+24h 关口电表自动回流核验已挂起</span>
        </div>

        <div className="table-scroll">
          <table className="energy-table">
            <thead>
              <tr>
                <th>调度工单号</th>
                <th>目标设备</th>
                <th>指令类型</th>
                <th>调度策略摘要</th>
                <th>预期峰值</th>
                <th>月度降本</th>
                <th>审批状态</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.order_id}>
                  <td className="mono-cell">{o.order_id}</td>
                  <td><span className="unit-pill">{o.target_unit_id}</span></td>
                  <td className="mono-dim">{o.dispatch_type}</td>
                  <td>{o.schedule_summary}</td>
                  <td className="mono-cell val-emerald">{fmtNum(o.expected_peak_kw)} kW</td>
                  <td className="mono-cell val-cyan">{fmtWanCny(o.expected_saving_cny)}</td>
                  <td>
                    <span className={`status-pill st-${(o.status || 'PROPOSED').toLowerCase()}`}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
