export type WarRoomAct = 1 | 2 | 3 | 4;

export type StrategyPreset = 'baseline' | 'plan_a' | 'plan_b' | 'custom';

export interface FinEntityRow {
  entity_id: string;
  entity_name: string;
  entity_role: 'CORE_TRADER' | 'SHELL_SPV' | 'UPSTREAM_MFG' | 'LOGISTICS_NODE' | 'CLUSTER_PEER' | string;
  cluster_code: string;
  cluster_name: string;
  parent_entity_id?: string;
  controller_person_id?: string;
  credit_rating: string;
  direct_exposure_amt: number;
  penetrated_exposure_amt: number;
  guarantee_circle_ratio: number;
  expected_credit_loss_amt: number;
  collateral_coverage_pct: number;
  default_prob_pct: number;
  contagion_hop: number;
  contagion_day: number;
  in_triangle_loop: number;
  risk_status: 'DEFAULTED' | 'CONTAGION_HIGH' | 'WATCH' | 'HEALTHY' | string;
  period_month: string;
  period_date: string;
  galaxy_x: number;
  galaxy_y: number;
}

export interface FinPersonRow {
  person_id: string;
  person_name: string;
  role_label: string;
  id_card_no: string;
  mobile_phone: string;
  personal_bank_acct: string;
  home_address: string;
  hidden_control_flag: number;
  controlled_entity_count: number;
  beneficial_ownership_pct: number;
  risk_tag: string;
}

export interface FinCreditFacilityRow {
  facility_id: string;
  entity_id: string;
  entity_name: string;
  cluster_code: string;
  facility_type: string;
  approved_limit_amt: number;
  drawn_amt: number;
  unused_limit_amt: number;
  direct_exposure_amt: number;
  penetrated_exposure_amt: number;
  expected_credit_loss_amt: number;
  collateral_value_amt: number;
  collateral_coverage_pct: number;
  concentration_ratio_pct: number;
  facility_status: string;
  period_month: string;
  period_date: string;
}

export interface FinGuaranteeRow {
  guarantee_id: string;
  guarantee_name: string;
  guarantor_entity_id: string;
  guaranteed_entity_id: string;
  guarantee_type: string;
  guarantee_amt: number;
  is_circle_edge: number;
  circle_leverage_ratio: number;
  contagion_lag_days: number;
  status: string;
  period_month: string;
  period_date: string;
}

export interface FinCommercialBillRow {
  bill_id: string;
  bill_title: string;
  drawer_entity_id: string;
  endorsee_entity_id: string;
  bill_amt: number;
  overdue_amt: number;
  maturity_date: string;
  bill_status: string;
  contagion_lag_days: number;
  period_month: string;
  period_date: string;
}

export interface FinCollateralRow {
  collateral_id: string;
  collateral_name: string;
  facility_id: string;
  entity_id: string;
  collateral_type: string;
  appraised_value_amt: number;
  haircut_pct: number;
  effective_value_amt: number;
  coverage_ratio_pct: number;
  replaceable_flag: number;
  status: string;
  period_month: string;
  period_date: string;
}

export interface FinRiskEventRow {
  event_id: string;
  event_title: string;
  entity_id: string;
  event_type: string;
  severity: string;
  trigger_amt: number;
  event_date: string;
  contagion_lag_days: number;
  summary: string;
  period_month: string;
  period_date: string;
}

export interface FinRiskTicketRow {
  ticket_id: string;
  entity_id: string;
  facility_id: string;
  ticket_type: string;
  proposal_summary: string;
  expected_saved_ecl_amt: number;
  verified_saved_ecl_amt: number;
  approval_stage: string;
  owner_role: string;
  status: string;
  period_month: string;
  period_date: string;
}

export interface SurgeryState {
  blanketPull: boolean;         // Plan A: blanket credit pull (causes bank-run misfire!)
  freezeShellLimits: boolean;   // Cut 1: freeze 3 shell unused limits (¥6,200万)
  severTriangleLoop: boolean;   // Cut 2: sever pulsing violet triangle guarantee loop
  swapCoreCollateral: boolean;  // Cut 3: replace collateral for ENT-MFG-01/02 with core AR
  extendHealthy60d: boolean;    // Cut 4: 60-day liquidity extension for healthy factories
  severedEdgeIds: string[];     // Interactive canvas click-to-cut edge keys
}

export interface SurgeryOutcome {
  strategyLabel: string;
  infectedCount: number;
  healthySavedCount: number;
  misfiredFactories: number;
  penetratedExposureWan: number;
  frozenLimitWan: number;
  eclWan: number;
  savedEclWan: number;
  eclReductionPct: number;
  collateralCoveragePct: number;
  circleLeverageRatio: number;
  nplRatioPct: number;
  dmnPassed: boolean;
  dmnGrade: 'LOW' | 'HIGH' | 'CRITICAL';
  dmnHeadline: string;
  breachedRules: string[];
  protectedEntityIds: Set<string>;
}

export interface DominoPoint {
  day: number;
  label: string;
  infectedCount: number;
  eclWan: number;
  waveTitle: string;
}

export const STRATEGY_PRESETS: Record<Exclude<StrategyPreset, 'custom'>, SurgeryState> = {
  baseline: {
    blanketPull: false,
    freezeShellLimits: false,
    severTriangleLoop: false,
    swapCoreCollateral: false,
    extendHealthy60d: false,
    severedEdgeIds: [],
  },
  plan_a: {
    blanketPull: true,
    freezeShellLimits: false,
    severTriangleLoop: false,
    swapCoreCollateral: false,
    extendHealthy60d: false,
    severedEdgeIds: [],
  },
  plan_b: {
    blanketPull: false,
    freezeShellLimits: true,
    severTriangleLoop: true,
    swapCoreCollateral: true,
    extendHealthy60d: true,
    severedEdgeIds: ['GUA-TRI-01', 'GUA-TRI-02', 'GUA-TRI-03', 'GUA-UP-01', 'GUA-UP-02'],
  },
};

export function fmtWan(v: number | null | undefined, digits = 0): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtYiOrWan(wan: number | null | undefined): string {
  const n = Number(wan ?? 0);
  if (!Number.isFinite(n)) return '¥0 万';
  if (Math.abs(n) >= 10000) {
    return `¥${(n / 10000).toFixed(2)} 亿`;
  }
  return `¥${fmtWan(n)} 万`;
}

export function computeDominoAtDay(
  eastEntities: FinEntityRow[],
  facilitiesNov: FinCreditFacilityRow[],
  day: number,
): {
  infectedIds: Set<string>;
  infectedCount: number;
  eclWan: number;
  stageHeadline: string;
  timelineCurve: DominoPoint[];
} {
  const facByEnt = new Map<string, FinCreditFacilityRow>();
  for (const f of facilitiesNov) facByEnt.set(f.entity_id, f);

  const calcForDay = (d: number) => {
    const ids = new Set<string>();
    let ecl = 0;
    for (const ent of eastEntities) {
      if (ent.contagion_day <= d) {
        ids.add(ent.entity_id);
        const f = facByEnt.get(ent.entity_id);
        ecl += f ? Number(f.expected_credit_loss_amt || 0) : Number(ent.expected_credit_loss_amt || 0);
      }
    }
    return { ids, ecl: Math.round(ecl) };
  };

  const cur = calcForDay(day);
  const checkpoints: Array<{ day: number; label: string; waveTitle: string }> = [
    { day: 0, label: 'T+0d', waveTitle: 'ENT-TRADE-09 商票拒付与司法冻结引爆' },
    { day: 7, label: 'T+7d', waveTitle: '首跳连带担保击穿启航供应链' },
    { day: 15, label: 'T+15d', waveTitle: '3家壳公司三角互保环全面引爆交叉违约' },
    { day: 30, label: 'T+30d', waveTitle: '商票背书链倒灌上游5家核心制造厂' },
    { day: 45, label: 'T+45d', waveTitle: '二层港口仓单与物流节点连锁断血' },
    { day: 60, label: 'T+60d', waveTitle: '全簇14家客户沦陷 · ECL飙升至1.38亿' },
    { day: 90, label: 'T+90d', waveTitle: '终态清算损失锁定 · 触穿不良率与集中度红线' },
  ];

  const timelineCurve: DominoPoint[] = checkpoints.map((cp) => {
    const r = calcForDay(cp.day);
    return {
      day: cp.day,
      label: cp.label,
      infectedCount: r.ids.size,
      eclWan: r.ecl,
      waveTitle: cp.waveTitle,
    };
  });

  const stage =
    [...checkpoints].reverse().find((c) => day >= c.day) ?? checkpoints[0]!;

  return {
    infectedIds: cur.ids,
    infectedCount: cur.ids.size,
    eclWan: cur.ecl,
    stageHeadline: `${stage.label} · ${stage.waveTitle}`,
    timelineCurve,
  };
}

export function computeSurgeryOutcome(
  eastEntities: FinEntityRow[],
  facilitiesNov: FinCreditFacilityRow[],
  surgery: SurgeryState,
): SurgeryOutcome {
  const basePenetrated = facilitiesNov.reduce((s, f) => s + Number(f.penetrated_exposure_amt || 0), 0) || 24500;
  const baseEcl = facilitiesNov.reduce((s, f) => s + Number(f.expected_credit_loss_amt || 0), 0) || 13800;

  if (surgery.blanketPull) {
    // Plan A: Blanket credit pull -> drains liquidity across all 9 healthy upstream/logistics nodes -> systemic bank-run!
    const eclWan = 11200;
    const saved = Math.max(0, Math.round(baseEcl - eclWan));
    return {
      strategyLabel: 'Plan A · 暴力一刀切全链抽贷（反面教材）',
      infectedCount: 13,
      healthySavedCount: 1,
      misfiredFactories: 9,
      penetratedExposureWan: 21500,
      frozenLimitWan: 3000,
      eclWan,
      savedEclWan: saved,
      eclReductionPct: Number(((saved / baseEcl) * 100).toFixed(1)),
      collateralCoveragePct: 44.0,
      circleLeverageRatio: 6.4,
      nplRatioPct: 4.18,
      dmnPassed: false,
      dmnGrade: 'CRITICAL',
      dmnHeadline: 'DMN 红线拦截：暴力抽贷诱发挤兑踩踏，误杀 9 家健康制造厂，不良率冲破 2.5% 红线！',
      breachedRules: [
        '单一集团穿透授信集中度超 2.0 亿红线',
        '预期信用损失 1.12 亿（不良率 4.18% > 2.5% 系统性误杀红线）',
        '有效押品覆盖率 44.0% < 65% 底线',
        '互保环未解耦，连带踩踏杠杆 6.4×',
      ],
      protectedEntityIds: new Set<string>(),
    };
  }

  const cutFactorEdge = Math.min(1, surgery.severedEdgeIds.length / 5);
  const hasFreeze = surgery.freezeShellLimits;
  const hasSever = surgery.severTriangleLoop || cutFactorEdge >= 0.6;
  const hasSwap = surgery.swapCoreCollateral;
  const hasExtend = surgery.extendHealthy60d;

  // Full Plan B exact blueprint calibration:
  // Freeze ¥6,200万 unused shell limit + sever triangle loop + swap collateral + 60d extension
  // -> infectedCount = 3 (<=3), ECL = ¥2,900万 (save ¥10,900万 = ¥1.09亿), coverage = 84.5%, circleRatio = 1.6x, DMN GREEN!
  let eclReduction = 0;
  let frozenLimitWan = 0;
  let coverage = 38.0;
  let circleRatio = 8.17;
  const protectedIds = new Set<string>();

  if (hasFreeze) {
    eclReduction += 3600;
    frozenLimitWan = 6200;
    coverage += 10.5;
    circleRatio -= 1.8;
  }
  if (hasSever) {
    eclReduction += 3400;
    coverage += 14.0;
    circleRatio -= 3.77;
    for (const e of eastEntities) {
      if (e.entity_role === 'LOGISTICS_NODE') protectedIds.add(e.entity_id);
    }
  } else if (surgery.severedEdgeIds.length > 0) {
    eclReduction += Math.round(3400 * cutFactorEdge);
    coverage += Number((14.0 * cutFactorEdge).toFixed(1));
    circleRatio -= Number((3.77 * cutFactorEdge).toFixed(2));
  }
  if (hasSwap) {
    eclReduction += 2400;
    coverage += 16.0;
    circleRatio -= 0.6;
    protectedIds.add('ENT-MFG-01');
    protectedIds.add('ENT-MFG-02');
    protectedIds.add('ENT-MFG-03');
  }
  if (hasExtend) {
    eclReduction += 1500;
    coverage += 6.0;
    circleRatio -= 0.4;
    protectedIds.add('ENT-MFG-04');
    protectedIds.add('ENT-MFG-05');
    protectedIds.add('ENT-SHELL-03');
  }

  const eclWan = Math.max(2900, Math.round(baseEcl - eclReduction));
  const savedEclWan = Math.round(baseEcl - eclWan);
  const penetratedExposureWan = Math.round(basePenetrated - frozenLimitWan);
  const collateralCoveragePct = Number(Math.min(84.5, coverage).toFixed(1));
  const circleLeverageRatio = Number(Math.max(1.6, circleRatio).toFixed(2));
  const infectedCount = Math.max(3, 14 - protectedIds.size);
  const healthySavedCount = Math.max(0, 14 - infectedCount);
  const nplRatioPct = Number(((eclWan / basePenetrated) * 5.2).toFixed(2));

  const breachedRules: string[] = [];
  if (penetratedExposureWan >= 20000) breachedRules.push(`单一集团穿透敞口 ${fmtYiOrWan(penetratedExposureWan)} ≥ ¥2.0 亿红线`);
  if (eclWan > 3500) breachedRules.push(`预期信用损失 ${fmtYiOrWan(eclWan)} > ¥3,500 万安全上限`);
  if (collateralCoveragePct < 65) breachedRules.push(`押品有效覆盖率 ${collateralCoveragePct}% < 65% 底线`);
  if (circleLeverageRatio >= 4.0) breachedRules.push(`互保环放大倍数 ${circleLeverageRatio}× ≥ 4.0× 警戒线`);

  const dmnPassed = eclWan <= 3500 && collateralCoveragePct >= 75 && circleLeverageRatio <= 2.2;
  const dmnGrade: 'LOW' | 'HIGH' | 'CRITICAL' = dmnPassed
    ? 'LOW'
    : breachedRules.length >= 2 || eclWan >= 8000
      ? 'CRITICAL'
      : 'HIGH';

  const isPlanB = hasFreeze && hasSever && hasSwap && hasExtend;
  const isBaseline = !hasFreeze && !hasSever && !hasSwap && !hasExtend && surgery.severedEdgeIds.length === 0;

  return {
    strategyLabel: isPlanB
      ? 'Plan B · 精准外科斩链与押品置换（推荐）'
      : isBaseline
        ? '无干预基线 · 多米诺自然传染'
        : '自定义手术刀点边斩链推演',
    infectedCount,
    healthySavedCount,
    misfiredFactories: 0,
    penetratedExposureWan,
    frozenLimitWan,
    eclWan,
    savedEclWan,
    eclReductionPct: Number(((savedEclWan / baseEcl) * 100).toFixed(1)),
    collateralCoveragePct,
    circleLeverageRatio,
    nplRatioPct,
    dmnPassed,
    dmnGrade,
    dmnHeadline: dmnPassed
      ? 'DMN 护栏全绿（LOW）：传染锁死 ≤ 3 家，净减损 ¥1.09 亿，0 家健康制造厂被误杀！'
      : isBaseline
        ? 'DMN 极高危拦截（CRITICAL）：14 家全面传染，ECL 达 ¥1.38 亿，亟需外科手术斩链！'
        : '部分红线仍未解除：请继续点选星系高危互保边或启用核心应收质押置换。',
    breachedRules,
    protectedEntityIds: protectedIds,
  };
}
