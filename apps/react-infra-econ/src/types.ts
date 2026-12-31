export type WarRoomAct = 1 | 2 | 3 | 4;

export interface InfraProjectRow {
  project_code: string;
  project_name: string;
  project_type: string;
  region_code: string;
  contract_total_amt: number;
  target_margin_pct: number;
  project_manager?: string;
  start_date?: string;
  plan_end_date?: string;
}

export interface InfraEconPeriodRow {
  econ_key: string;
  project_code: string;
  project_name: string;
  project_type: string;
  region_code: string;
  period_month: string;
  period_date: string;
  plan_output_amt: number;
  actual_output_amt: number;
  output_completion_pct: number;
  owner_billed_amt: number;
  unbilled_wip_amt: number;
  budget_cost_amt: number;
  actual_cost_amt: number;
  subcontract_cost_amt: number;
  material_cost_amt: number;
  cost_overrun_amt: number;
  gross_profit_amt: number;
  gross_margin_pct: number;
  target_margin_pct: number;
  margin_gap_pp: number;
  margin_erosion_amt: number;
  ar_balance_amt: number;
  ar_overdue_90d_amt: number;
  two_funds_total_amt: number;
  two_funds_ratio_pct: number;
  cash_in_amt: number;
  cash_out_amt: number;
  net_cash_flow_amt: number;
  cash_deficit_amt: number;
  unapproved_claim_amt: number;
  high_risk_contract_cnt: number;
  high_risk_subcontract_amt: number;
}

export interface InfraCostVarianceRow {
  variance_key: string;
  project_code: string;
  period_month: string;
  period_date: string;
  cost_category: string;
  cost_category_label?: string;
  primary_contract_no: string;
  budget_cost_amt: number;
  actual_cost_amt: number;
  cost_overrun_amt: number;
  cost_overrun_rate_pct: number;
}

export interface InfraChangeClaimRow {
  claim_no: string;
  project_code: string;
  contract_no: string;
  claim_date: string;
  period_date: string;
  claim_reason: string;
  claimed_amt: number;
  approved_amt: number;
  claim_status: string;
}

export interface InfraContractRow {
  contract_no: string;
  project_code: string;
  vendor_code: string;
  vendor_name: string;
  qual_level?: string;
  safety_license_expiry_date?: string;
  contract_name: string;
  contract_type: string;
  contract_amount: number;
  signed_date: string;
  prepayment_ratio_pct: number;
  payment_terms_days: number;
  erp_status: string;
  settled_total_amt: number;
  over_budget_amt: number;
  unapproved_claim_amt: number;
  high_prepay_exposure_amt: number;
  ai_contract_amount?: number | null;
  ai_prepayment_ratio_pct?: number | null;
  ai_payment_terms_days?: number | null;
  ai_back_to_back_clause?: string | null;
  ai_price_adjustment_cap?: string | null;
  compliance_grade?: string | null;
  compliance_score?: number | null;
  compliance_status?: string | null;
  registration_status?: string | null;
}

export interface InfraGovernanceTicketRow {
  ticket_id: string;
  project_code: string;
  contract_no?: string;
  period_date?: string;
  ticket_type: string;
  root_cause_code?: string;
  proposal_summary: string;
  expected_recovery_amt: number;
  verified_recovery_amt?: number;
  owner_role?: string;
  status: string;
}

export interface RecoveryLevers {
  /** 分包超计量核减 & 补签背靠背比例 (0..100) */
  subcontractCutPct: number;
  /** K18+300 断层变更四方签证确权比例 (0..100) */
  claimCertPct: number;
  /** 逾期应收与在途回款清收加速比例 (0..100) */
  arCollectPct: number;
}

export interface SimulationOutcome {
  marginPct: number;
  grossProfitAmt: number;
  marginErosionAmt: number;
  twoFundsTotalAmt: number;
  twoFundsRatioPct: number;
  netCashFlowAmt: number;
  subcontractSavedAmt: number;
  claimCertifiedAmt: number;
  arCollectedAmt: number;
  prepayBufferReleasedAmt: number;
  totalRecoveryAmt: number;
  guardrailGrade: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  guardrailLabel: string;
  passesRedline: boolean;
}

export const PLAN_PRESETS: Array<{
  id: 'plan_a' | 'plan_b' | 'plan_c';
  code: string;
  name: string;
  tagline: string;
  recommended?: boolean;
  levers: RecoveryLevers;
}> = [
  {
    id: 'plan_a',
    code: 'Plan A',
    name: '稳健协商止损',
    tagline: '先核减一半超计量、启动变更资料补齐',
    levers: { subcontractCutPct: 50, claimCertPct: 55, arCollectPct: 45 },
  },
  {
    id: 'plan_b',
    code: 'Plan B',
    name: '双清止损组合拳',
    tagline: '补签背靠背+核减+断层确权+加速清收',
    recommended: true,
    levers: { subcontractCutPct: 95, claimCertPct: 95, arCollectPct: 95 },
  },
  {
    id: 'plan_c',
    code: 'Plan C',
    name: '极端保现金流',
    tagline: '冻结高危进度款并全额压降应收',
    levers: { subcontractCutPct: 65, claimCertPct: 70, arCollectPct: 100 },
  },
];

export function computeSimulation(
  base: InfraEconPeriodRow,
  levers: RecoveryLevers,
  subcontractOverrun = 590,
  materialOverrun = 220,
): SimulationOutcome {
  const s1 = Math.max(0, Math.min(100, levers.subcontractCutPct)) / 100;
  const s2 = Math.max(0, Math.min(100, levers.claimCertPct)) / 100;
  const s3 = Math.max(0, Math.min(100, levers.arCollectPct)) / 100;

  const actualOutput = Number(base.actual_output_amt) || 10000;
  const cumOutput =
    base.two_funds_ratio_pct > 0
      ? (Number(base.two_funds_total_amt) / Number(base.two_funds_ratio_pct)) * 100
      : 32000;

  // 1) 分包超计量核减 + 补签调价封顶连带降低主材价差敞口
  const subcontractSavedAmt = Math.round(subcontractOverrun * s1);
  const materialCapSavedAmt = Math.round(materialOverrun * 0.65 * s1);
  const profitLift = subcontractSavedAmt + materialCapSavedAmt;

  // 2) K18+300 断层变更确权 (WIP -> 结算回款)
  const unapprovedClaim = Number(base.unapproved_claim_amt) || 1620;
  const claimCertifiedAmt = Math.round(unapprovedClaim * s2);

  // 3) 90天以上逾期应收及当月滞后回款加速清收
  const overdueAr = Number(base.ar_overdue_90d_amt) || 920;
  const arCollectedAmt = Math.round(overdueAr * s3);

  // 4) 补签背靠背条款后可延缓/对冲的预付垫资敞口
  const prepayBufferReleasedAmt = Math.round(1800 * s1);

  const grossProfitAmt = Number((Number(base.gross_profit_amt) + profitLift).toFixed(1));
  const marginPct = Number(((grossProfitAmt / actualOutput) * 100).toFixed(2));
  const marginErosionAmt = Math.max(
    0,
    Math.round(Number(base.margin_erosion_amt) - profitLift),
  );

  // 两金压降：变更确权回笼+逾期应收清收+背靠背对冲挂账+常规催收压降
  const twoFundsReduction = Math.round(
    claimCertifiedAmt + arCollectedAmt + prepayBufferReleasedAmt * 0.78 + subcontractSavedAmt * 0.65,
  );
  const twoFundsTotalAmt = Math.max(4200, Math.round(Number(base.two_funds_total_amt) - twoFundsReduction));
  const twoFundsRatioPct = Number(((twoFundsTotalAmt / cumOutput) * 100).toFixed(2));

  // 经营净现金流改善：变更确权首期到账(82%)+逾期清收+暂停超额分包拨付
  const cashLift = Math.round(
    claimCertifiedAmt * 0.85 + arCollectedAmt + prepayBufferReleasedAmt * 0.55 + subcontractSavedAmt * 0.6,
  );
  const netCashFlowAmt = Math.round(Number(base.net_cash_flow_amt) + cashLift);

  const totalRecoveryAmt = subcontractSavedAmt + claimCertifiedAmt + arCollectedAmt;

  let guardrailGrade: SimulationOutcome['guardrailGrade'] = 'CRITICAL';
  let guardrailLabel = '严重风险（双红线未解除）';
  if (twoFundsRatioPct <= 35 && marginPct >= 9.5 && netCashFlowAmt >= 0) {
    guardrailGrade = 'LOW';
    guardrailLabel = '回归健康高原（符合集团红线）';
  } else if (twoFundsRatioPct <= 38 && marginPct >= 7.5) {
    guardrailGrade = 'MEDIUM';
    guardrailLabel = '风险可控（接近安全边界）';
  } else if (twoFundsRatioPct <= 42 || marginPct >= 6.0) {
    guardrailGrade = 'HIGH';
    guardrailLabel = '高风险预警（仍需加大压降）';
  }

  return {
    marginPct,
    grossProfitAmt,
    marginErosionAmt,
    twoFundsTotalAmt,
    twoFundsRatioPct,
    netCashFlowAmt,
    subcontractSavedAmt,
    claimCertifiedAmt,
    arCollectedAmt,
    prepayBufferReleasedAmt,
    totalRecoveryAmt,
    guardrailGrade,
    guardrailLabel,
    passesRedline: twoFundsRatioPct <= 35 && marginPct >= 9.5 && netCashFlowAmt >= 0,
  };
}

export function fmtWan(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  return Number(n).toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
