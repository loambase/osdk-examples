export type WarRoomAct = 1 | 2 | 3 | 4;

export type BleedStreamKey = 'return' | 'refund_only' | 'ad' | 'kol';

export interface MktEcSkuRow {
  sku_id: string;
  sku_name: string;
  category: string;
  unit_cost: number;
  shipping_ins_cost: number;
}

export interface MktEcProductionBatchRow {
  batch_id: string;
  factory_name: string;
  batch_date: string;
  defect_batch_qty: number;
  qc_note: string;
}

export interface MktEcKolCampaignRow {
  campaign_id: string;
  kol_name: string;
  period_date: string;
  slot_fee: number;
  commission_rate: number;
  gross_gmv: number;
  refund_amount: number;
  ad_spend: number;
  net_profit: number;
  loss_amount: number;
  true_roi: number;
}

export interface MktEcOrderRow {
  order_id: string;
  sku_id: string;
  campaign_id: string;
  batch_id: string;
  carrier_name: string;
  order_date: string;
  gmv_amount: number;
}

export interface MktEcRefundRow {
  refund_id: string;
  order_id: string;
  sku_id: string;
  campaign_id: string;
  batch_id: string;
  carrier_name: string;
  refund_date: string;
  refund_amount: number;
  refund_only_amount: number;
  return_type: string;
  return_reason: string;
}

export interface MktEcAdSpendRow {
  ad_id: string;
  sku_id: string;
  campaign_id: string;
  ad_date: string;
  ad_spend: number;
}

export interface MktEcProfitPeriodRow {
  profit_key: string;
  sku_id: string;
  sku_name: string;
  period_date: string;
  gross_gmv: number;
  refund_amount: number;
  ad_spend: number;
  net_profit: number;
  net_loss_amount: number;
  return_rate_pct: number;
  is_fake_bestseller: string;
}

export interface MktEcReturnPeriodRow {
  return_key: string;
  sku_id: string;
  sku_name: string;
  kol_name: string;
  batch_id: string;
  factory_name: string;
  period_date: string;
  shipped_orders: number;
  returned_orders: number;
  return_amount: number;
  refund_only_amount: number;
  return_rate_pct: number;
  top_reason: string;
}

export interface MktEcActionTicketRow {
  ticket_id: string;
  scenario_code: string;
  ref_key: string;
  sku_id: string;
  period_date: string;
  root_cause_label: string;
  action_type: string;
  priority: string;
  assignee: string;
  status: string;
  target_saved_amount: number;
  actual_saved_amount: number;
  remark: string;
}

export interface StopBleedLevers {
  /** 下架隔离偏码缺陷批次比例 0..100 */
  batchIsolatePct: number;
  /** 关停低效千川投流计划比例 0..100 */
  adCutPct: number;
  /** 高坑位费达人改纯佣比例 0..100 */
  kolFeeToCommPct: number;
}

export interface BaselineAggregate {
  grossGmv: number;
  octGrossGmv: number;
  gmvGrowthPct: number;
  totalRefund: number;
  refundOnlyAmt: number;
  normalReturnAmt: number;
  totalAdSpend: number;
  totalKolSlotFee: number;
  cogsAndFulfillment: number;
  netProfit: number;
  fakeBestsellerLoss: number;
  blendedReturnRatePct: number;
  heroSkuProfit: MktEcProfitPeriodRow | null;
  bleedingAdSpend: number;
  bleedingKolSlotFee: number;
  bleedingKolRoi: number;
}

export interface StopBleedOutcome {
  afterGmv: number;
  gmvDropPct: number;
  afterNormalReturn: number;
  afterRefundOnly: number;
  afterAdSpend: number;
  afterKolSlotFee: number;
  afterCogs: number;
  afterNetProfit: number;
  afterReturnRatePct: number;
  afterKolRoi: number;
  batchReturnSaved: number;
  refundOnlySaved: number;
  adSpendSaved: number;
  kolFeeSaved: number;
  trafficLossCost: number;
  totalProfitDelta: number;
  /** DMN 3 项硬红线护栏 */
  gmvCliffBreached: boolean;
  returnRedlineBreached: boolean;
  kolRoiBreached: boolean;
  allGuardrailsPassed: boolean;
  guardrailGrade: 'HEALTHY' | 'HIGH' | 'CRITICAL';
  guardrailHeadline: string;
}

export type PresetKey = 'baseline' | 'plan_a' | 'plan_b' | 'custom';

export const STOP_BLEED_PRESETS: Array<{
  id: 'baseline' | 'plan_a' | 'plan_b';
  code: string;
  name: string;
  tagline: string;
  levers: StopBleedLevers;
}> = [
  {
    id: 'baseline',
    code: 'REALITY',
    name: '大促失血现状',
    tagline: '不干预：瑕疵批次持续发货 + 千川盲投 + 固定坑位费三杀',
    levers: { batchIsolatePct: 0, adCutPct: 0, kolFeeToCommPct: 0 },
  },
  {
    id: 'plan_a',
    code: 'PLAN A',
    name: '粗暴停投全部千川',
    tagline: '盲目一刀切砍投流 -80%，将击穿 DMN「GMV 跌幅 ≤ 25%」红线',
    levers: { batchIsolatePct: 0, adCutPct: 80, kolFeeToCommPct: 0 },
  },
  {
    id: 'plan_b',
    code: 'PLAN B · 推荐',
    name: '外科精准止血组合拳',
    tagline: '隔离偏码批次 100% + 精准砍低效千川 28% + 达人改纯佣 50%',
    levers: { batchIsolatePct: 100, adCutPct: 28, kolFeeToCommPct: 50 },
  },
];

export function fmtWan(yuan: number, digits = 1): string {
  const wan = yuan / 10000;
  return wan.toFixed(digits);
}

export function fmtSignedWan(yuan: number, digits = 1): string {
  const sign = yuan > 0 ? '+' : yuan < 0 ? '-' : '';
  return `${sign}¥${Math.abs(yuan / 10000).toFixed(digits)}万`;
}

export function fmtYuan(yuan: number): string {
  const sign = yuan < 0 ? '-' : '';
  return `${sign}¥${Math.round(Math.abs(yuan)).toLocaleString('zh-CN')}`;
}

export function computeBaselineAggregate(
  profits: MktEcProfitPeriodRow[],
  returns: MktEcReturnPeriodRow[],
  kols: MktEcKolCampaignRow[],
): BaselineAggregate {
  const novProfits = profits.filter((p) => p.period_date === '20261130');
  const octProfits = profits.filter((p) => p.period_date === '20261031');
  const novReturns = returns.filter((r) => r.period_date === '20261130');
  const novKols = kols.filter((k) => k.period_date === '20261130');

  const grossGmv = novProfits.reduce((s, r) => s + (Number(r.gross_gmv) || 0), 0);
  const octGrossGmv = octProfits.reduce((s, r) => s + (Number(r.gross_gmv) || 0), 0);
  const gmvGrowthPct = octGrossGmv > 0 ? ((grossGmv - octGrossGmv) / octGrossGmv) * 100 : 0;

  const totalRefund = novProfits.reduce((s, r) => s + (Number(r.refund_amount) || 0), 0);
  const refundOnlyAmt = novReturns.reduce((s, r) => s + (Number(r.refund_only_amount) || 0), 0);
  const normalReturnAmt = Math.max(0, totalRefund - refundOnlyAmt);

  const totalAdSpend = novProfits.reduce((s, r) => s + (Number(r.ad_spend) || 0), 0);
  const totalKolSlotFee = novKols.reduce((s, r) => s + (Number(r.slot_fee) || 0), 0);
  const netProfit = novProfits.reduce((s, r) => s + (Number(r.net_profit) || 0), 0);
  const fakeBestsellerLoss = novProfits
    .filter((r) => Number(r.net_profit) < 0)
    .reduce((s, r) => s + Math.abs(Number(r.net_profit) || 0), 0);

  // Derive residual COGS & fulfillment so flows balance strictly to live netProfit
  const cogsAndFulfillment = Math.max(
    0,
    grossGmv - totalRefund - totalAdSpend - totalKolSlotFee - netProfit,
  );
  const blendedReturnRatePct = grossGmv > 0 ? (totalRefund / grossGmv) * 100 : 0;

  const heroSkuProfit =
    novProfits.find((p) => p.sku_id === 'SKU-COAT-901') ??
    [...novProfits].sort((a, b) => Number(a.net_profit) - Number(b.net_profit))[0] ??
    null;

  const bleedingAdSpend = novProfits
    .filter((p) => Number(p.net_profit) < 0)
    .reduce((s, p) => s + (Number(p.ad_spend) || 0), 0);

  const bleedingKols = novKols.filter((k) => Number(k.net_profit) < 0);
  const bleedingKolSlotFee = bleedingKols.reduce((s, k) => s + (Number(k.slot_fee) || 0), 0);
  const bleedingKolRoi =
    bleedingKols.length > 0
      ? Math.min(...bleedingKols.map((k) => Number(k.true_roi) || 1.0))
      : 2.5;

  return {
    grossGmv,
    octGrossGmv,
    gmvGrowthPct,
    totalRefund,
    refundOnlyAmt,
    normalReturnAmt,
    totalAdSpend,
    totalKolSlotFee,
    cogsAndFulfillment,
    netProfit,
    fakeBestsellerLoss,
    blendedReturnRatePct,
    heroSkuProfit,
    bleedingAdSpend,
    bleedingKolSlotFee,
    bleedingKolRoi,
  };
}

export function computeStopBleedOutcome(
  base: BaselineAggregate,
  levers: StopBleedLevers,
): StopBleedOutcome {
  const b = Math.max(0, Math.min(100, levers.batchIsolatePct)) / 100;
  const a = Math.max(0, Math.min(100, levers.adCutPct)) / 100;
  const k = Math.max(0, Math.min(100, levers.kolFeeToCommPct)) / 100;

  // 1. GMV impact:
  //    - Cutting ad spend sharply (Plan A: 80% without batch fix) triggers severe GMV cliff (-38.4%)
  //    - Surgical ad cut (<=35%) targets only bleeding SKUs with mild GMV drag (~6.4%)
  //    - Isolating bad batch temporarily shifts only ~2.0% out-of-stock gap while switching to FAC01
  const adGmvDropFrac = a <= 0.35 ? a * 0.22 : 0.35 * 0.22 + (a - 0.35) * 0.68;
  const batchGmvDropFrac = b * 0.022;
  const kolGmvDropFrac = k * 0.008;
  const totalGmvDropFrac = Math.min(0.65, adGmvDropFrac + batchGmvDropFrac + kolGmvDropFrac);
  const afterGmv = Math.round(base.grossGmv * (1 - totalGmvDropFrac));
  const gmvDropPct = Number((totalGmvDropFrac * 100).toFixed(1));

  // 2. Return & Refund-Only recovery (driven by isolating defect batches BATCH-202611-B & FAC02-2611B + switching carrier)
  const excessNormalReturn = Math.max(0, base.normalReturnAmt - base.grossGmv * 0.11);
  const batchReturnReduction = Math.round(excessNormalReturn * b * 0.82);
  const adReturnReduction = Math.round(base.normalReturnAmt * a * 0.16);
  const afterNormalReturn = Math.max(
    Math.round(afterGmv * 0.105),
    base.normalReturnAmt - batchReturnReduction - adReturnReduction,
  );
  // Real profit contribution of preventing a return (shipping ins + reverse logistics + markdown damage ~42% of return GMV)
  const batchReturnSaved = Math.round((base.normalReturnAmt - afterNormalReturn) * 0.48);

  const refundOnlySaved = Math.round(base.refundOnlyAmt * (b * 0.86 + a * 0.06));
  const afterRefundOnly = Math.max(0, base.refundOnlyAmt - refundOnlySaved);

  // 3. Ad spend savings (focused first on bleeding ad spend, then general spend)
  const adSpendSaved = Math.round(
    a <= 0.35
      ? base.bleedingAdSpend * (a / 0.35) * 0.65
      : base.bleedingAdSpend * 0.65 + (base.totalAdSpend - base.bleedingAdSpend * 0.65) * ((a - 0.35) / 0.65),
  );
  const afterAdSpend = Math.max(0, base.totalAdSpend - adSpendSaved);

  // 4. KOL slot fee converted to pure commission (saves fixed slot fee bleed on losing campaigns)
  const kolFeeSaved = Math.round(base.bleedingKolSlotFee * k * 0.92);
  const afterKolSlotFee = Math.max(0, base.totalKolSlotFee - kolFeeSaved);

  // 5. Contribution margin lost from dropped healthy GMV (heavy penalty when cutting >35% ads)
  const lostGmv = Math.max(0, base.grossGmv - afterGmv);
  const marginalProfitRate = a > 0.4 ? 0.34 : 0.14;
  const trafficLossCost = Math.round(lostGmv * marginalProfitRate);

  const totalProfitDelta =
    batchReturnSaved + refundOnlySaved + adSpendSaved + kolFeeSaved - trafficLossCost;
  const afterNetProfit = Math.round(base.netProfit + totalProfitDelta);

  const afterTotalRefund = afterNormalReturn + afterRefundOnly;
  const afterReturnRatePct =
    afterGmv > 0 ? Number(((afterTotalRefund / afterGmv) * 100).toFixed(1)) : 0;

  const afterCogs = Math.max(
    0,
    afterGmv - afterTotalRefund - afterAdSpend - afterKolSlotFee - afterNetProfit,
  );

  // KOL True ROI recovers as defect batch returns drop and fixed slot fee converts to pure commission
  const afterKolRoi = Number(
    (base.bleedingKolRoi + b * 1.18 + k * 1.15 + Math.min(a, 0.35) * 0.65).toFixed(2),
  );

  // 3 Hard DMN Guardrails
  const gmvCliffBreached = gmvDropPct > 25.0;
  const returnRedlineBreached = afterReturnRatePct > 25.0;
  const kolRoiBreached = afterKolRoi < 2.0;
  const allGuardrailsPassed = !gmvCliffBreached && !returnRedlineBreached && !kolRoiBreached && afterNetProfit > 0;

  let guardrailGrade: 'HEALTHY' | 'HIGH' | 'CRITICAL' = 'HEALTHY';
  let guardrailHeadline = '全部 DMN 红线通过 · 推荐执行外科止血方案';
  if (gmvCliffBreached) {
    guardrailGrade = 'CRITICAL';
    guardrailHeadline = `触穿「店铺流量断崖红线」：GMV 暴跌 -${gmvDropPct}%（红线 ≤ 25%）`;
  } else if (afterNetProfit <= 0 || returnRedlineBreached) {
    guardrailGrade = 'CRITICAL';
    guardrailHeadline = `退货失血未收敛（退货率 ${afterReturnRatePct}% > 25% 红线）`;
  } else if (kolRoiBreached) {
    guardrailGrade = 'HIGH';
    guardrailHeadline = `达人真实 ROI ${afterKolRoi} 仍低于 2.0 复投基线，建议提升纯佣比例`;
  }

  return {
    afterGmv,
    gmvDropPct,
    afterNormalReturn,
    afterRefundOnly,
    afterAdSpend,
    afterKolSlotFee,
    afterCogs,
    afterNetProfit,
    afterReturnRatePct,
    afterKolRoi,
    batchReturnSaved,
    refundOnlySaved,
    adSpendSaved,
    kolFeeSaved,
    trafficLossCost,
    totalProfitDelta,
    gmvCliffBreached,
    returnRedlineBreached,
    kolRoiBreached,
    allGuardrailsPassed,
    guardrailGrade,
    guardrailHeadline,
  };
}
