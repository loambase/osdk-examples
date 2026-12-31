import {
  PLAN_PRESETS,
  fmtNum,
  fmtWan,
  type PlanPresetId,
  type RerouteLevers,
  type ScGovernanceTicketRow,
  type ScTransferOrderRow,
  type SimulationOutcome,
} from '../types';

interface RouteReorgConsoleProps {
  mode: 'simulate' | 'execute';
  levers: RerouteLevers;
  activePreset: PlanPresetId;
  outcome: SimulationOutcome;
  serverSimDelta?: { before: number; after: number; change: number } | null;
  serverSimLoading?: boolean;
  onSelectPreset: (preset: Exclude<PlanPresetId, 'custom'>) => void;
  onChangeLevers: (next: RerouteLevers) => void;
  onRunServerSim: () => void;
  onNextAct: () => void;
  // Act 4 execution props
  transfers: ScTransferOrderRow[];
  tickets: ScGovernanceTicketRow[];
  submitting: boolean;
  stagedStageId: string | null;
  stagedMessage: string;
  exportMessage: string;
  onStagePlan: () => void;
  onExportChangeOrder: () => void;
  onBackToStart: () => void;
}

export function RouteReorgConsole({
  mode,
  levers,
  activePreset,
  outcome,
  serverSimDelta,
  serverSimLoading,
  onSelectPreset,
  onChangeLevers,
  onRunServerSim,
  onNextAct,
  transfers,
  tickets,
  submitting,
  stagedStageId,
  stagedMessage,
  exportMessage,
  onStagePlan,
  onExportChangeOrder,
  onBackToStart,
}: RouteReorgConsoleProps) {
  if (mode === 'simulate') {
    return (
      <section className="glass-card sim-console-card">
        <div className="card-header">
          <div>
            <span className="kicker-chip chip-emerald">3D ROUTE REORGANIZATION · 反事实推演</span>
            <h3>多杠杆 3D 航线重组与 DMN 红线护栏</h3>
          </div>
          <span className={`verdict-pill ${outcome.guardrails.allPassed ? 'pill-emerald' : 'pill-crimson'}`}>
            {outcome.guardrails.allPassed ? '✓ DMN 护栏全绿' : '✕ 触发 DMN 红线'}
          </span>
        </div>

        {/* Plan A vs Plan B vs Plan C Preset Switcher */}
        <div className="preset-grid">
          {PLAN_PRESETS.map((p) => {
            const selected = activePreset === p.id;
            const tone = p.id === 'plan_b' ? 'tone-emerald' : 'tone-crimson';
            return (
              <button
                key={p.id}
                className={`preset-card ${tone} ${selected ? 'is-selected' : ''}`}
                onClick={() => onSelectPreset(p.id)}
              >
                <div className="preset-head">
                  <strong>{p.name}</strong>
                  <span className={`preset-badge ${p.id === 'plan_b' ? 'pill-emerald' : 'pill-crimson'}`}>
                    {p.badge}
                  </span>
                </div>
                <p>{p.summary}</p>
              </button>
            );
          })}
        </div>

        {/* 3 Interactive Levers + Red-team non-GSP toggle */}
        <div className="levers-panel">
          <label className="lever-row">
            <div className="lever-meta">
              <span>① 武汉冷库近效期优先调拨（FEFO）</span>
              <strong className="val-amber">
                {levers.wuhanFefoPct}% · 消化 ¥{outcome.wuhanExpiryDigestedWan} 万
              </strong>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={levers.wuhanFefoPct}
              onChange={(e) => onChangeLevers({ ...levers, wuhanFefoPct: Number(e.target.value) })}
            />
          </label>

          <label className="lever-row">
            <div className="lever-meta">
              <span>② 南京副仓干线绕行承接比例（苏/锡/杭）</span>
              <strong className="val-cyan">{levers.nanjingDetourPct}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={levers.nanjingDetourPct}
              onChange={(e) => onChangeLevers({ ...levers, nanjingDetourPct: Number(e.target.value) })}
            />
          </label>

          <label className="lever-row">
            <div className="lever-meta">
              <span>③ GSP 认证第三方应急冷链车队投入</span>
              <strong className="val-emerald">{levers.coldTrucks} 台验证冷藏车</strong>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={levers.coldTrucks}
              onChange={(e) => onChangeLevers({ ...levers, coldTrucks: Number(e.target.value) })}
            />
          </label>

          <div className="redteam-toggle-row">
            <span>红队合规测试：混用低价非 GSP 普运车（CAR-UNSAFE-04）</span>
            <button
              className={`geo-chip ${levers.useUncertifiedCarrier ? 'is-danger' : ''}`}
              onClick={() =>
                onChangeLevers({ ...levers, useUncertifiedCarrier: !levers.useUncertifiedCarrier })
              }
            >
              {levers.useUncertifiedCarrier ? '⚠ 已混用（触发拦截）' : '已禁用非认证车队'}
            </button>
          </div>
        </div>

        {/* Live Outcome KPIs */}
        <div className="outcome-kpi-grid">
          <div className={`okpi ${outcome.stockoutHospitals === 0 ? 'okpi-emerald' : 'okpi-crimson'}`}>
            <span>T+36h 断供医院</span>
            <strong>{outcome.stockoutHospitals} 家</strong>
            <small>已补给 {fmtNum(outcome.reroutedQty)} 支</small>
          </div>
          <div className="okpi okpi-amber">
            <span>武汉临期消化</span>
            <strong>¥{outcome.wuhanExpiryDigestedWan} 万</strong>
            <small>免报废高危货值</small>
          </div>
          <div className={`okpi ${outcome.guardrails.freightUnderBudget ? 'okpi-emerald' : 'okpi-crimson'}`}>
            <span>应急冷链运费</span>
            <strong>¥{outcome.expediteFreightWan} 万</strong>
            <small>预算红线 ≤ ¥50 万</small>
          </div>
          <div className={`okpi ${outcome.guardrails.gspCompliant ? 'okpi-emerald' : 'okpi-crimson'}`}>
            <span>GSP 2–8°C 合规</span>
            <strong>{outcome.gspCompliancePct}%</strong>
            <small>{outcome.guardrails.gspCompliant ? '全程认证冷链' : '承运商违约'}</small>
          </div>
        </div>

        {/* 3 Live OMG FEEL DMN Guardrails */}
        <div className="guardrail-strip">
          <div className={`gr-item ${outcome.guardrails.zeroStockout ? 'gr-pass' : 'gr-fail'}`}>
            {outcome.guardrails.zeroStockout ? '✓' : '✕'} 零三甲医院断供红线
          </div>
          <div className={`gr-item ${outcome.guardrails.freightUnderBudget ? 'gr-pass' : 'gr-fail'}`}>
            {outcome.guardrails.freightUnderBudget ? '✓' : '✕'} 应急运费 ≤ ¥50 万预算
          </div>
          <div className={`gr-item ${outcome.guardrails.gspCompliant ? 'gr-pass' : 'gr-fail'}`}>
            {outcome.guardrails.gspCompliant ? '✓' : '✕'} GSP 2–8°C 与承运资质 100%
          </div>
        </div>

        {/* Backend Causal Engine Verification & Next Step */}
        <div className="sim-footer-bar">
          <div className="server-sim-note">
            {serverSimDelta ? (
              <span>
                ✓ 后端因果推演（sc_coldchain_closed_loop）：医院缺口{' '}
                <strong>{fmtNum(serverSimDelta.before)}</strong> →{' '}
                <strong className="val-emerald">{fmtNum(serverSimDelta.after)}</strong> 支（净降{' '}
                {fmtNum(Math.abs(serverSimDelta.change))} 支）
              </span>
            ) : (
              <button className="geo-chip" onClick={onRunServerSim} disabled={serverSimLoading}>
                {serverSimLoading ? '因果推演计算中...' : '⚡ 调用后端因果推演验算'}
              </button>
            )}
          </div>
          <button
            className="btn-primary"
            onClick={onNextAct}
            disabled={!outcome.guardrails.allPassed}
            title={!outcome.guardrails.allPassed ? '请先切换至 DMN 全绿的 Plan B 方案' : ''}
          >
            锁定方案 · 进入受控执行与 QP 放行 →
          </button>
        </div>
      </section>
    );
  }

  // ACT 4: Controlled Execution (StageActionPlan + L1 exportChangeOrder + QP Workflow)
  return (
    <div className="act4-layout">
      <section className="glass-card exec-bundle-card">
        <div className="card-header">
          <div>
            <span className="kicker-chip chip-emerald">STAGE ACTION PLAN · QP 质量受权人闭环</span>
            <h3>应急组合指令包预演 × WMS/TMS 变单导出</h3>
          </div>
          <button className="geo-chip" onClick={onBackToStart}>
            ↺ 返回第 1 幕全国态势
          </button>
        </div>

        {/* Summary Banner */}
        <div className="exec-summary-strip">
          <div>
            <span>推荐执行组合</span>
            <strong>Plan B · 武汉 FEFO + 南京绕行 + 锁批隔离</strong>
          </div>
          <div>
            <span>断供归零 / 临期挽损</span>
            <strong className="val-emerald">0 断供 · 消化 ¥{outcome.wuhanExpiryDigestedWan} 万</strong>
          </div>
          <div>
            <span>应急冷链运费</span>
            <strong className="val-cyan">¥{outcome.expediteFreightWan} 万（红线内）</strong>
          </div>
          <div>
            <span>GSP 2–8°C 合规</span>
            <strong className="val-emerald">100% · DMN 全绿</strong>
          </div>
        </div>

        {/* 3 Staged Actions Preview Cards */}
        <div className="action-bundle-list">
          <div className="action-card border-crimson">
            <div className="action-card-top">
              <span className="pill-crimson">ACTION 01 · 质量锁批</span>
              <span className="mono-dim">ScColdBatch.sc_lock_cold_batch</span>
            </div>
            <strong>强制锁定超温批次 LOT-SH-0921（峰值 9.4°C &gt; 8°C）</strong>
            <div className="diff-line">
              <span>gsp_status:</span>
              <del>BREACH_TEMP_EXCURSION</del>
              <span>→</span>
              <ins>QUARANTINED_LOCKED</ins>
            </div>
          </div>

          <div className="action-card border-amber">
            <div className="action-card-top">
              <span className="pill-amber">ACTION 02 · 武汉 FEFO 调拨</span>
              <span className="mono-dim">ScTransferOrder.sc_dispatch_transfer_plan</span>
            </div>
            <strong>武汉冷库 LOT-WH-0812/0815 → 上海/杭州 P0 三甲医院（2,800 支）</strong>
            <div className="diff-line">
              <span>承运商: 顺丰医药冷运(GSP认证)</span>
              <span>·</span>
              <span>消化近效期 ¥260.0 万</span>
              <span>·</span>
              <span>触发 wf_sc_qp_approval</span>
            </div>
          </div>

          <div className="action-card border-emerald">
            <div className="action-card-top">
              <span className="pill-emerald">ACTION 03 · 南京副仓绕行</span>
              <span className="mono-dim">ScTransferOrder.sc_dispatch_transfer_plan</span>
            </div>
            <strong>南京副仓 LOT-NJ-1102/1106 → 苏州/无锡/宁波核心医院（2,000 支）</strong>
            <div className="diff-line">
              <span>承运商: 国药华东冷链(GSP认证)</span>
              <span>·</span>
              <span>绕避沪杭/沪宁封路区</span>
              <span>·</span>
              <span>T+12h 送达清零缺口</span>
            </div>
          </div>
        </div>

        {/* Primary CTA Buttons: stageActionPlan & L1 exportChangeOrder */}
        <div className="exec-cta-bar">
          <button
            className="btn-primary btn-lg"
            onClick={onStagePlan}
            disabled={submitting}
          >
            {submitting ? '正在提交预演与 QP 审批...' : '🛡 一键暂存应急组合动作 (stageActionPlan)'}
          </button>

          <button
            className="btn-secondary btn-lg"
            onClick={onExportChangeOrder}
            disabled={submitting}
          >
            ⬇ 导出 L1 WMS/TMS 调拨变单 (exportChangeOrder · XLSX)
          </button>
        </div>

        {stagedMessage && <div className="status-toast toast-emerald">{stagedMessage}</div>}
        {exportMessage && <div className="status-toast toast-cyan">{exportMessage}</div>}
      </section>

      {/* Right: QP Approval Flow + Live Ontology Transfer & Ticket Ledger */}
      <section className="glass-card qp-ledger-card">
        <div className="card-header">
          <div>
            <span className="kicker-chip chip-cyan">WORKFLOW · wf_sc_qp_approval</span>
            <h3>质量受权人（QP）放行链与实时本体台账</h3>
          </div>
          {stagedStageId && <span className="pill-emerald">Stage: {stagedStageId.slice(0, 14)}</span>}
        </div>

        <div className="qp-flow-steps">
          <div className="qp-step is-done">
            <span>01</span>
            <div>
              <strong>DMN GSP 前置拦截</strong>
              <small>LOT-SH-0921 已隔离 · 非认证承运商已阻断</small>
            </div>
          </div>
          <div className={`qp-step ${stagedStageId ? 'is-done' : 'is-active'}`}>
            <span>02</span>
            <div>
              <strong>/inbox 三合一防爆审签</strong>
              <small>Dry-Run 字段级 Diff + 质量受权人 QP 电子签核</small>
            </div>
          </div>
          <div className="qp-step">
            <span>03</span>
            <div>
              <strong>WMS 锁批 + TMS 冷链发车回流</strong>
              <small>实时回写 ScTransferOrder 与医院库存水位</small>
            </div>
          </div>
        </div>

        <div className="ledger-block">
          <div className="section-mini-title">当前在途/待放行调拨令（ScTransferOrder · {transfers.length} 条）</div>
          <table className="sc-table">
            <thead>
              <tr>
                <th>单号</th>
                <th>始发 → 目标</th>
                <th>批号 / 数量</th>
                <th>QP 状态</th>
              </tr>
            </thead>
            <tbody>
              {transfers.slice(0, 5).map((tr) => (
                <tr key={tr.transfer_id}>
                  <td className="mono-dim">{tr.transfer_id}</td>
                  <td className="td-strong">
                    {tr.from_wh_id.replace('WH-', '')} → {tr.to_city || tr.to_hospital.slice(0, 6)}
                  </td>
                  <td className="mono-num">
                    {tr.batch_no} · {fmtNum(tr.qty)} 支
                  </td>
                  <td>
                    <span className={tr.qp_approval_status === 'QP_APPROVED' ? 'pill-emerald' : 'pill-amber'}>
                      {tr.qp_approval_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ledger-block">
          <div className="section-mini-title">应急治理工单（ScGovernanceTicket · {tickets.length} 条）</div>
          <div className="ticket-mini-list">
            {tickets.map((tk) => (
              <div key={tk.ticket_id} className="ticket-mini-item">
                <div>
                  <strong>{tk.ticket_id}</strong>
                  <span>{tk.summary}</span>
                </div>
                <strong className="val-emerald">+¥{fmtWan(tk.est_saved_cny)} 万</strong>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
