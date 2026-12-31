interface RewindContractBridgeProps {
  onBackToStart: () => void;
}

export function RewindContractBridge({ onBackToStart }: RewindContractBridgeProps) {
  return (
    <div className="rewind-grid">
      <div className="glass-card rewind-hero">
        <div className="rewind-banner">
          <span className="rewind-chip">⏪ TIME REWIND · 倒带 33 天</span>
          <span className="mono-dim">2026-11-30 → 2026-10-28</span>
        </div>
        <h2>如果 10 月 28 日就启用「#5+#51 新签合同合规风控」？</h2>
        <p className="rewind-lead">
          无需改造现有 ERP，合同 PDF 拖入后自动经 <strong>PyMuPDF 切片 + 多模态抽取 + 7 大 OMG FEEL 红线裁决</strong>，
          在签约前夜直接阻断高危敞口，让 11 月毛利率稳稳停留在目标健康区。
        </p>

        <div className="rewind-cards">
          <div className="contract-case-card case-blocked">
            <div className="case-top">
              <span className="case-code">CON-SUB-2026-088.pdf</span>
              <span className="pill-danger">95 分 · 极高危阻断</span>
            </div>
            <h4>陕西宏鑫建工 · 初支与喷混劳务分包合同（4,800 万）</h4>
            <ul>
              <li>预付款比例 <strong>25%</strong>（触犯集团 ≤15% 红线）</li>
              <li>付款条件 <strong>UNCONDITIONAL</strong>（缺失背靠背 + 30天倒挂）</li>
              <li>材料调价 <strong>UNCAPPED</strong>（无封顶风险敞口）</li>
              <li>分包商 <strong>安许证已于 2026-10-15 过期</strong></li>
            </ul>
            <div className="case-footer footer-red">
              已推送指挥中心顶栏灵动岛「待审批」· 避免标段毛利暴跌 -5.9 pp
            </div>
          </div>

          <div className="contract-case-card case-review">
            <div className="case-top">
              <span className="case-code">CON-MAT-2026-091.pdf</span>
              <span className="pill-amber">低置信 · 人工复核</span>
            </div>
            <h4>华铁新型建材 · 高强管片与型钢采购合同（3,200 万）</h4>
            <ul>
              <li>ERP 台账登记金额：<strong>3,200 万元</strong></li>
              <li>PDF 第 2 页手写批注大写金额：<strong>3,350 万元</strong></li>
              <li>AI 置信度门控拦截：<strong>PENDING_REVIEW</strong>（不擅自覆盖）</li>
              <li>零侵入 ENRICHMENT 扩展侧表完整保留核对轨迹</li>
            </ul>
            <div className="case-footer footer-amber">
              向法务总监证明：AI 知道自己什么时候不确定，绝不胡改金额
            </div>
          </div>
        </div>

        <div className="rewind-bottom-bar">
          <div className="before-after-strip">
            <span className="ba-item ba-bad">未拦截：11月毛利 <strong>3.4%</strong></span>
            <span className="ba-arrow">⟹</span>
            <span className="ba-item ba-good">源头拦截后：11月毛利稳守 <strong>11.5%</strong> · 守住 <strong>2,210 万</strong></span>
          </div>
          <button className="ghost-btn" onClick={onBackToStart}>
            ↻ 回到第一幕全景走廊
          </button>
        </div>
      </div>
    </div>
  );
}
