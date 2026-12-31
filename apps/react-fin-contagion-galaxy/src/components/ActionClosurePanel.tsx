import { formatMaskedValue } from '@loambase/osdk-react';
import {
  fmtWan,
  fmtYiOrWan,
  type FinPersonRow,
  type FinRiskTicketRow,
  type SurgeryOutcome,
} from '../types';

interface ActionClosurePanelProps {
  persons: FinPersonRow[];
  personMaskedProps: Record<string, string>;
  tickets: FinRiskTicketRow[];
  outcome: SurgeryOutcome;
  clsSimulateMasked: boolean;
  onToggleClsPreview: () => void;
  submitting: boolean;
  stagedMessage: string;
  onStagePlan: () => void;
  onBackToStart: () => void;
}

export function ActionClosurePanel({
  persons,
  personMaskedProps,
  tickets,
  outcome,
  clsSimulateMasked,
  onToggleClsPreview,
  submitting,
  stagedMessage,
  onStagePlan,
  onBackToStart,
}: ActionClosurePanelProps) {
  const effectiveMaskedProps = clsSimulateMasked
    ? {
        ...personMaskedProps,
        id_card_no: 'CLS_MASKED',
        mobile_phone: 'CLS_MASKED',
        personal_bank_acct: 'CLS_MASKED',
        home_address: 'CLS_MASKED',
      }
    : personMaskedProps;

  return (
    <div className="act-grid act4-grid">
      <section className="glass-card closure-actions-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 04 · CONTROLLED EXECUTION & DUAL-APPROVAL CLOSURE</span>
            <h2>受控执行组合包（授信冻结令 + 押品置换协议 + 法务保全工单）</h2>
          </div>
          <span className="pill-emerald">预计减损 {fmtYiOrWan(outcome.savedEclWan)}</span>
        </div>

        <div className="staged-bundle-list">
          <div className="bundle-item">
            <div className="bundle-idx">01</div>
            <div className="bundle-body">
              <div className="bundle-title">
                <strong>授信冻结令 · FinCreditFacility.fin_freeze_credit_limit</strong>
                <span className="risk-tag-high">HIGH RISK · 实时锁额</span>
              </div>
              <p>冻结启航供应链（FAC-ENT-SHELL-01-202611）未用授信 ¥2,600 万（联动锁定 3 家壳公司合计 ¥6,200 万未用额度，状态置为 FROZEN）。</p>
            </div>
          </div>

          <div className="bundle-item">
            <div className="bundle-idx">02</div>
            <div className="bundle-body">
              <div className="bundle-title">
                <strong>担保斩链与核心应收质押置换 · FinRiskTicket.fin_dispatch_risk_ticket</strong>
                <span className="risk-tag-med">DUAL APPROVAL · 压降 ¥4,500万</span>
              </div>
              <p>为华润精密特钢 / 浙东电解铜箔解除关联连带担保，置换国家电网与宁德时代独立核心应收池质押，并授予 60 天缓释展期。</p>
            </div>
          </div>

          <div className="bundle-item">
            <div className="bundle-idx">03</div>
            <div className="bundle-body">
              <div className="bundle-title">
                <strong>司法首封保全工单 · FinRiskTicket.fin_dispatch_risk_ticket</strong>
                <span className="risk-tag-med">LEGAL · 锁定 ¥2,200万</span>
              </div>
              <p>针对华东晟达贸易及共控壳公司核心存货仓单发起司法首封保全，自动触发风控委员会双人防自审审批流（wf_fin_risk_dual_approval）。</p>
            </div>
          </div>
        </div>

        <div className="dual-approval-track">
          <div className="da-step is-done">
            <span>STEP 1</span>
            <strong>沙盘 Dry-Run Diff 预演</strong>
            <small>OMG FEEL 护栏全绿通过</small>
          </div>
          <div className="da-arrow">→</div>
          <div className="da-step is-active">
            <span>STEP 2</span>
            <strong>一审：授信风控总监复核</strong>
            <small>WS_BUILDER · 4h SLA</small>
          </div>
          <div className="da-arrow">→</div>
          <div className="da-step">
            <span>STEP 3</span>
            <strong>二审：风控委员会双人终审</strong>
            <small>WS_ADMIN · 严禁自审</small>
          </div>
          <div className="da-arrow">→</div>
          <div className="da-step">
            <span>STEP 4</span>
            <strong>回写核心信贷与 /inbox 闭环</strong>
            <small>审计留痕 · 零幻觉</small>
          </div>
        </div>

        <div className="closure-cta-bar">
          <button className="primary-cta" disabled={submitting} onClick={onStagePlan}>
            {submitting ? '正在拉起宿主防爆预演框...' : '⚡ 一键预演并暂存外科斩链组合方案 (stageActionPlan)'}
          </button>
          <button className="ghost-btn" onClick={onBackToStart}>
            返回第 1 幕星系全景
          </button>
        </div>

        {stagedMessage && (
          <div className="staged-toast" role="status">
            {stagedMessage}
          </div>
        )}
      </section>

      <aside className="side-stack">
        <div className="glass-card cls-audit-card">
          <div className="card-subhead">
            <span>CLS 列级敏感信息脱敏验证（FinPerson PII）</span>
            <button className="tiny-link-btn" onClick={onToggleClsPreview}>
              {clsSimulateMasked ? '切换委员会授权态' : '预览专员 CLS 脱敏态'}
            </button>
          </div>
          <p className="cls-desc">
            策略 <code>fin_analyst_pii_cls</code> 对 <code>WS_MEMBER</code> 自动遮蔽实控人身份证号、手机号、个人收款账户与地址；前端经 <code>formatMaskedValue</code> 渲染，严格杜绝脱敏字符串导致的 <code>NaN</code> 异常。
          </p>
          <div className="cls-table">
            <div className="cls-row cls-head">
              <span>实控人</span>
              <span>身份证号</span>
              <span>核心收款账户</span>
            </div>
            {persons.slice(0, 3).map((p) => {
              const row = clsSimulateMasked
                ? { ...p, id_card_no: '***', mobile_phone: '***', personal_bank_acct: '***', home_address: '***' }
                : p;
              return (
              <div className="cls-row" key={p.person_id}>
                <div>
                  <strong>{p.person_name}</strong>
                  <small>{p.controlled_entity_count} 家主体</small>
                </div>
                <code>
                  {formatMaskedValue(
                    row as unknown as Record<string, unknown>,
                    'id_card_no',
                    effectiveMaskedProps,
                    { maskedLabel: '310*********** (CLS 遮蔽)' },
                  )}
                </code>
                <code>
                  {formatMaskedValue(
                    row as unknown as Record<string, unknown>,
                    'personal_bank_acct',
                    effectiveMaskedProps,
                    { maskedLabel: '6222 **** **** (CLS 遮蔽)' },
                  )}
                </code>
              </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card tickets-live-card">
          <div className="card-subhead">
            <span>已入库风控处置工单（实时本体）</span>
            <span className="mono-dim">{tickets.length} 条记录</span>
          </div>
          <div className="ticket-mini-list">
            {tickets.slice(0, 4).map((t) => (
              <div className="ticket-mini-item" key={t.ticket_id}>
                <div className="tmi-top">
                  <span className="mono-id">{t.ticket_id}</span>
                  <span className="tmi-save">减损 ¥{fmtWan(t.expected_saved_ecl_amt)}万</span>
                </div>
                <div className="tmi-sum">{t.proposal_summary}</div>
                <div className="tmi-meta">
                  <span>{t.entity_id}</span>
                  <span>{t.approval_stage}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
