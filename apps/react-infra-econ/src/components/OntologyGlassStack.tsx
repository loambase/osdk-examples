import type { InfraCostVarianceRow, InfraEconPeriodRow } from '../types';
import { fmtWan } from '../types';

interface OntologyGlassStackProps {
  counts: {
    contracts: number;
    costVariances: number;
    changeClaims: number;
    periods: number;
    tickets: number;
    ganttProjects: number;
    decisionModels: number;
  };
  activeStep: number;
  highRiskContractNo?: string;
  subOverrunAmt?: number;
  marginGapPp?: number;
}

const LAYERS = [
  {
    id: 'L4',
    title: 'L4 治理行动层',
    desc: '审批收件箱 · 止损工单 · Shadow 账本',
    badge: 'Action 2PC',
    color: '#34d399',
  },
  {
    id: 'L3',
    title: 'L3 因果与规则层',
    desc: '本体多跳因果权重 · OMG FEEL 裁决护栏',
    badge: 'FEEL + Causal',
    color: '#a78bfa',
  },
  {
    id: 'L2',
    title: 'L2 语义本体层',
    desc: '合同 / 成本节超 / 变更 / 核算期 / 甘特',
    badge: 'Ontology Graph',
    color: '#38bdf8',
  },
  {
    id: 'L1',
    title: 'L1 多源与文档层',
    desc: 'ERP台账 · 媒体附件 · 变更签证',
    badge: 'Zero-Intrusive',
    color: '#f59e0b',
  },
];

export function OntologyGlassStack({
  counts,
  activeStep,
  highRiskContractNo,
  subOverrunAmt,
  marginGapPp,
}: OntologyGlassStackProps) {
  const layerStats: Record<string, string> = {
    L4: `${counts.tickets} 张工单`,
    L3: `${counts.decisionModels} 决策模型 · 实时裁决`,
    L2: `${counts.periods} 期次 · ${counts.costVariances} 节超 · ${counts.ganttProjects} 甘特项目`,
    L1: `${counts.contracts} 份合同 · ${counts.changeClaims} 变更`,
  };

  return (
    <div className="glass-card glass-stack-card">
      <div className="card-head compact-head">
        <div>
          <span className="eyebrow">2.5D 分层本体玻璃栈</span>
          <h3>为什么不是普通 BI？四层活体穿透架构</h3>
        </div>
        <span className="live-dot-pill">SDK 实时图谱</span>
      </div>

      <div className="glass-stack-scene">
        <div className="glass-stack-column">
          {LAYERS.map((layer, idx) => {
            const isHighlighted = activeStep >= 3 - idx;
            return (
              <div
                key={layer.id}
                className={`glass-plane ${isHighlighted ? 'plane-lit' : ''}`}
                style={{
                  ['--plane-accent' as string]: layer.color,
                  ['--plane-index' as string]: idx,
                }}
              >
                <div className="plane-left">
                  <span className="plane-id" style={{ color: layer.color }}>
                    {layer.id}
                  </span>
                  <div>
                    <div className="plane-title">{layer.title}</div>
                    <div className="plane-desc">{layer.desc}</div>
                  </div>
                </div>
                <div className="plane-right">
                  <span className="plane-badge" style={{ borderColor: layer.color, color: layer.color }}>
                    {layer.badge}
                  </span>
                  <span className="plane-stat">{layerStats[layer.id]}</span>
                </div>
              </div>
            );
          })}
          <div className="conduit-beam" />
          <div className="conduit-pulse" />
        </div>
      </div>

      <div className="stack-chain-footer">
        <span className="chain-node node-red">{highRiskContractNo || '加载合同…'}</span>
        <span className="chain-arrow">→</span>
        <span className="chain-node node-amber">
          {typeof subOverrunAmt === 'number' ? `超支 ${fmtWan(subOverrunAmt)}万` : '计算中…'}
        </span>
        <span className="chain-arrow">→</span>
        <span className="chain-node node-red">
          {typeof marginGapPp === 'number' ? `毛利 -${marginGapPp.toFixed(1)}pp` : '—'}
        </span>
        <span className="chain-arrow">→</span>
        <span className="chain-node node-green">{counts.tickets} 工单止损</span>
      </div>
    </div>
  );
}

export type _UnusedGlassTypes = { v?: InfraCostVarianceRow; p?: InfraEconPeriodRow };
