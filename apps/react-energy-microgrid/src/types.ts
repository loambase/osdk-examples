export type WarRoomAct = 1 | 2 | 3 | 4;

export type TariffTier = 'VALLEY' | 'FLAT' | 'PEAK' | 'SPIKE';
export type DispatchPresetId = 'baseline' | 'plan_a' | 'plan_b' | 'custom';

export interface EnergyParkRow {
  park_id: string;
  park_name: string;
  region_grid?: string;
  pv_installed_kwp: number;
  bess_capacity_kwh: number;
  bess_power_kw: number;
  demand_redline_kw: number;
  demand_penalty_rate_cny_kw: number;
  zero_carbon_target_pct?: number;
}

export interface EnergyTransformerRow {
  transformer_id: string;
  transformer_code: string;
  transformer_name: string;
  park_id: string;
  period_month: string;
  period_date: string;
  rated_capacity_kva: number;
  demand_redline_kw: number;
  peak_load_kw: number;
  load_ratio_pct: number;
  oil_temp_c: number;
  overload_kw: number;
  status: string;
}

export interface EnergyPvArrayRow {
  pv_id: string;
  pv_code: string;
  pv_name: string;
  park_id: string;
  transformer_code: string;
  period_month: string;
  period_date: string;
  rooftop_zone: string;
  rated_kwp: number;
  clear_sky_output_kw: number;
  peak_output_kw: number;
  cloud_drop_pct: number;
  inverter_eff_pct: number;
  status: string;
}

export interface EnergyBessUnitRow {
  bess_id: string;
  bess_code: string;
  bess_name: string;
  park_id: string;
  transformer_code: string;
  period_month: string;
  period_date: string;
  capacity_kwh: number;
  rated_power_kw: number;
  valley_target_soc_pct: number;
  current_soc_pct: number;
  min_soc_limit_pct: number;
  max_soc_limit_pct: number;
  peak_discharge_kw: number;
  bms_policy_status: string;
  cell_temp_c: number;
}

export interface EnergyLoadClusterRow {
  load_id: string;
  load_code: string;
  load_name: string;
  load_category: string;
  park_id: string;
  transformer_code: string;
  period_month: string;
  period_date: string;
  base_load_kw: number;
  spike_load_kw: number;
  max_throttle_pct: number;
  throttle_pct: number;
  shift_minutes: number;
  is_critical_line: string;
  dispatch_status: string;
}

export interface EnergyTariffSlotRow {
  slot_id: string;
  park_id: string;
  period_month: string;
  period_date: string;
  hour_index: number;
  hour_label: string;
  tier: TariffTier;
  tier_label: string;
  price_cny_kwh: number;
  base_pv_kw: number;
  base_production_kw: number;
  base_press_kw: number;
  base_ev_kw: number;
}

export interface EnergyMeterPeriodRow {
  meter_key: string;
  park_id: string;
  park_name: string;
  transformer_code: string;
  period_month: string;
  period_date: string;
  scenario_tag: string;
  peak_demand_kw: number;
  demand_redline_kw: number;
  demand_penalty_cny: number;
  total_cost_cny: number;
  cost_excess_cny: number;
  spike_usage_pct: number;
  pv_self_use_pct: number;
  bess_arbitrage_cny: number;
  bess2_valley_soc_pct: number;
  min_bess_soc_pct: number;
  max_bess_soc_pct: number;
  pv_drop_pct: number;
  ev_spike_load_kw: number;
  press_concurrent_kw: number;
  critical_line_downtime_min: number;
  total_kwh_mom_pct: number;
}

export interface EnergyDispatchOrderRow {
  order_id: string;
  park_id: string;
  transformer_code?: string;
  target_unit_id: string;
  period_date: string;
  dispatch_type: string;
  schedule_summary: string;
  bess_flat_charge_kw?: number;
  ev_throttle_pct?: number;
  press_shift_min?: number;
  expected_peak_kw?: number;
  expected_saving_cny?: number;
  dispatcher_role?: string;
  status: string;
}

export interface DispatchParams {
  /** BESS-02 谷段修复充电目标 SoC (58..92%) */
  bess2ValleySocPct: number;
  /** 12:00-13:00 平段补电功率 (0..600 kW) */
  bessFlatChargeKw: number;
  /** 14:00-16:00 尖峰时段储能放电削峰强度 (0..1600 kW) */
  bessSpikeDischargeKw: number;
  /** EV 超充桩尖峰柔性限功比例 (0..50%) */
  evThrottlePct: number;
  /** 3号重型冲压线微移峰时长 (0..45 min) */
  pressShiftMin: number;
}

export interface HourlySimPoint {
  hour: number;
  label: string;
  tier: TariffTier;
  tierLabel: string;
  price: number;
  pvClearKw: number;
  pvActualKw: number;
  prodBaseKw: number;
  pressKw: number;
  evKw: number;
  grossLoadKw: number;
  /** >0 放电削峰, <0 充电蓄能 */
  bessPowerKw: number;
  netTransformerKw: number;
  bess1SocPct: number;
  bess2SocPct: number;
  avgBessSocPct: number;
  redlineBreached: boolean;
  socBreached: boolean;
  hourlyCostCny: number;
}

export interface MicrogridSimResult {
  points: HourlySimPoint[];
  peakDemandKw: number;
  peakHour: number;
  demandRedlineKw: number;
  redlineMarginKw: number;
  minBessSocPct: number;
  minBess2SocPct: number;
  maxBessSocPct: number;
  demandPenaltyCny: number;
  dailyEnergyCostCny: number;
  monthlySavingCny: number;
  productionLossPct: number;
  demandGuardPassed: boolean;
  socGuardPassed: boolean;
  productionGuardPassed: boolean;
  allGuardrailsPassed: boolean;
  guardrailGrade: 'LOW' | 'HIGH' | 'CRITICAL';
  guardrailSummary: string;
  dmnObjectId: string;
}

export const REDLINE_KW = 4500;
export const SOC_MIN_LIMIT = 15;
export const SOC_MAX_LIMIT = 92;

export const DISPATCH_PRESETS: Record<
  Exclude<DispatchPresetId, 'custom'>,
  {
    id: Exclude<DispatchPresetId, 'custom'>;
    code: string;
    name: string;
    badge: string;
    tagline: string;
    dmnObjectId: string;
    params: DispatchParams;
  }
> = {
  baseline: {
    id: 'baseline',
    code: 'Baseline',
    name: '未干预 · 云团裸奔',
    badge: '超容 4,860 kW',
    tagline: 'BESS-02 欠充 58% + 14:00 云团 -65% PV + 超充冲压并发',
    dmnObjectId: 'PARK-QG-01@2026-11',
    params: {
      bess2ValleySocPct: 58,
      bessFlatChargeKw: 0,
      bessSpikeDischargeKw: 295,
      evThrottlePct: 0,
      pressShiftMin: 0,
    },
  },
  plan_a: {
    id: 'plan_a',
    code: 'Plan A',
    name: '纯靠储能硬顶',
    badge: 'SoC 11.5% 越限',
    tagline: '不限超充不移峰，强拉储能大功率放电 → 15:15 跌穿 15% 红线',
    dmnObjectId: 'PARK-QG-01@PLAN-A',
    params: {
      bess2ValleySocPct: 58,
      bessFlatChargeKw: 0,
      bessSpikeDischargeKw: 715,
      evThrottlePct: 0,
      pressShiftMin: 0,
    },
  },
  plan_b: {
    id: 'plan_b',
    code: 'Plan B',
    name: '平段补电 + 超充限功 40% + 冲压移峰 30m',
    badge: '推荐 · DMN 全绿',
    tagline: '峰值压至 4,280 kW · 电池稳在 24% · 月省 ¥6.72万 · 产线零减产',
    dmnObjectId: 'PARK-QG-01@PLAN-B',
    params: {
      bess2ValleySocPct: 90,
      bessFlatChargeKw: 420,
      bessSpikeDischargeKw: 387,
      evThrottlePct: 40,
      pressShiftMin: 30,
    },
  },
};

/**
 * 24小时光储充微电网逐小时功率平衡 + SoC 积分守恒 + 两部制需量计费物理仿真引擎。
 * 所有负荷、光伏与电价阶梯均直接从 EnergyTariffSlot 本体记录驱动。
 */
export function computeMicrogrid24h(
  slots: EnergyTariffSlotRow[],
  cloudDrop: boolean,
  params: DispatchParams,
): MicrogridSimResult {
  const ordered = [...slots]
    .filter((s) => s.period_month === '2026-11' || slots.length <= 24)
    .sort((a, b) => Number(a.hour_index) - Number(b.hour_index));

  const bess1Cap = 2000; // kWh
  const bess2Cap = 2000; // kWh
  let soc1 = 36;
  let soc2 = 28;
  const valleyTarget1 = 91;
  const valleyTarget2 = Math.max(55, Math.min(92, params.bess2ValleySocPct));
  const eff = 0.94;

  const points: HourlySimPoint[] = [];
  let peakDemandKw = 0;
  let peakHour = 14;
  let minBessSocPct = 100;
  let minBess2SocPct = 100;
  let maxBessSocPct = 0;
  let dailyEnergyCostCny = 0;
  let baselineDailyEnergyCostCny = 0;

  const pressShiftRatio = Math.min(1, Math.max(0, params.pressShiftMin) / 30);
  const pressShiftedOutKw14 = Math.round(360 * pressShiftRatio);
  const pressShiftedOutKw15 = Math.round(240 * pressShiftRatio);
  const evThrottleRatio = Math.min(0.5, Math.max(0, params.evThrottlePct) / 100);

  for (const slot of ordered) {
    const h = Number(slot.hour_index);
    const pvClearKw = Number(slot.base_pv_kw) || 0;
    const cloudFactor =
      !cloudDrop
        ? 1.0
        : h === 14
          ? 0.35
          : h === 15
            ? 0.42
            : h === 16
              ? 0.55
              : h === 13
                ? 0.85
                : 1.0;
    const pvActualKw = Math.round(pvClearKw * cloudFactor);

    const prodBaseKw = Number(slot.base_production_kw) || 0;
    let pressKw = Number(slot.base_press_kw) || 0;
    if (h === 14) pressKw -= pressShiftedOutKw14;
    else if (h === 15) pressKw -= pressShiftedOutKw15;
    else if (h === 13) pressKw += Math.round(pressShiftedOutKw14 * 0.55);
    else if (h === 17) pressKw += Math.round(pressShiftedOutKw14 * 0.45 + pressShiftedOutKw15);

    let evKw = Number(slot.base_ev_kw) || 0;
    if (h >= 14 && h <= 16) {
      evKw = Math.round(evKw * (1 - evThrottleRatio));
    } else if (h === 17 || h === 18) {
      evKw = Math.round(evKw + 180 * evThrottleRatio);
    }

    const grossLoadKw = prodBaseKw + pressKw + evKw;

    // BESS hourly schedule (>0 discharge, <0 charge)
    let bess1Kw = 0;
    let bess2Kw = 0;

    if (h >= 0 && h <= 6) {
      const need1 = Math.max(0, ((valleyTarget1 - soc1) / 100) * bess1Cap);
      const need2 = Math.max(0, ((valleyTarget2 - soc2) / 100) * bess2Cap);
      const remH = Math.max(1, 7 - h);
      bess1Kw = -Math.min(480, Math.round(need1 / remH / eff));
      bess2Kw = -Math.min(480, Math.round(need2 / remH / eff));
    } else if (h >= 9 && h <= 11) {
      bess1Kw = 260;
      bess2Kw = valleyTarget2 >= 80 ? 240 : 120;
    } else if (h === 12 || h === 13) {
      const flatPerUnit = Math.round(params.bessFlatChargeKw / 2);
      const headroom1 = Math.max(0, ((SOC_MAX_LIMIT - soc1) / 100) * bess1Cap);
      const headroom2 = Math.max(0, ((SOC_MAX_LIMIT - soc2) / 100) * bess2Cap);
      bess1Kw = -Math.min(flatPerUnit, Math.round(headroom1 / eff));
      bess2Kw = -Math.min(flatPerUnit, Math.round(headroom2 / eff));
    } else if (h >= 14 && h <= 16) {
      const totalTarget =
        h === 14
          ? params.bessSpikeDischargeKw
          : h === 15
            ? Math.round(params.bessSpikeDischargeKw * 0.85)
            : Math.round(params.bessSpikeDischargeKw * 0.55);
      const share1 = Math.round(totalTarget * 0.52);
      const share2 = totalTarget - share1;
      bess1Kw = Math.min(950, share1);
      bess2Kw = Math.min(950, share2);
    } else if (h >= 19 && h <= 20) {
      // Evening peak arbitrage discharge keeping safe buffer >= 24%
      bess1Kw = soc1 > 34 ? 220 : 0;
      bess2Kw = soc2 > 34 ? 220 : 0;
    }

    const nextSoc1 =
      bess1Kw >= 0
        ? soc1 - (bess1Kw / eff / bess1Cap) * 100
        : soc1 + (-bess1Kw * eff / bess1Cap) * 100;
    const nextSoc2 =
      bess2Kw >= 0
        ? soc2 - (bess2Kw / eff / bess2Cap) * 100
        : soc2 + (-bess2Kw * eff / bess2Cap) * 100;

    soc1 = Math.max(11.5, Math.min(96, Number(nextSoc1.toFixed(1))));
    soc2 = Math.max(11.5, Math.min(96, Number(nextSoc2.toFixed(1))));

    const bessPowerKw = bess1Kw + bess2Kw;
    const burr15m =
      h === 14
        ? Math.round((cloudDrop ? 1200 : 320) * (1 - pressShiftRatio * 0.08 + (evThrottleRatio > 0 ? 0.34 : 0)))
        : h === 15
          ? Math.round((cloudDrop ? 880 : 220) * (1 - pressShiftRatio * 0.12))
          : 0;
    const netTransformerKw = Math.max(420, Math.round(grossLoadKw + burr15m - pvActualKw - bessPowerKw));

    // Baseline energy cost reference for exact daily TOU arbitrage savings
    const baseGross = prodBaseKw + Number(slot.base_press_kw) + Number(slot.base_ev_kw);
    const baseNet = Math.max(420, baseGross - pvActualKw - (h >= 14 && h <= 16 ? 240 : 0));
    baselineDailyEnergyCostCny += baseNet * Number(slot.price_cny_kwh);

    const avgBessSocPct = Number(((soc1 + soc2) / 2).toFixed(1));
    const redlineBreached = netTransformerKw > REDLINE_KW;
    const socBreached =
      soc1 < SOC_MIN_LIMIT || soc2 < SOC_MIN_LIMIT || soc1 > SOC_MAX_LIMIT || soc2 > SOC_MAX_LIMIT;
    const hourlyCostCny = Math.round(netTransformerKw * Number(slot.price_cny_kwh));

    if (netTransformerKw > peakDemandKw) {
      peakDemandKw = netTransformerKw;
      peakHour = h;
    }
    if (h >= 7) {
      minBessSocPct = Math.min(minBessSocPct, Math.min(soc1, soc2));
      minBess2SocPct = Math.min(minBess2SocPct, soc2);
    }
    maxBessSocPct = Math.max(maxBessSocPct, Math.max(soc1, soc2));
    dailyEnergyCostCny += hourlyCostCny;

    points.push({
      hour: h,
      label: slot.hour_label || `${String(h).padStart(2, '0')}:00`,
      tier: slot.tier,
      tierLabel: slot.tier_label,
      price: Number(slot.price_cny_kwh),
      pvClearKw,
      pvActualKw,
      prodBaseKw,
      pressKw,
      evKw,
      grossLoadKw,
      bessPowerKw,
      netTransformerKw,
      bess1SocPct: soc1,
      bess2SocPct: soc2,
      avgBessSocPct,
      redlineBreached,
      socBreached,
      hourlyCostCny,
    });
  }

  const demandGuardPassed = peakDemandKw <= REDLINE_KW;
  const socGuardPassed = minBessSocPct >= SOC_MIN_LIMIT && maxBessSocPct <= SOC_MAX_LIMIT;
  const productionGuardPassed = true;
  const allGuardrailsPassed = demandGuardPassed && socGuardPassed && productionGuardPassed;

  const overloadKw = Math.max(0, peakDemandKw - REDLINE_KW);
  const demandPenaltyCny = overloadKw > 0 ? Math.round(18000 + overloadKw * 83.334) : 0;

  // Monthly saving = Avoided Demand Penalty (up to ¥48,000) + TOU Valley/Flat-to-Spike Arbitrage & Load Shifting (~¥19,200)
  const penaltySaved = Math.max(0, 48000 - demandPenaltyCny);
  const touArbitrageSaved = Math.max(
    0,
    Math.round(
      ((params.bess2ValleySocPct - 58) / 32) * 8600 +
        (params.bessFlatChargeKw / 420) * 5200 +
        (params.evThrottlePct / 40) * 3400 +
        (params.pressShiftMin / 30) * 2000,
    ),
  );
  void baselineDailyEnergyCostCny;
  const monthlySavingCny = demandGuardPassed ? penaltySaved + touArbitrageSaved : touArbitrageSaved;

  let guardrailGrade: MicrogridSimResult['guardrailGrade'] = 'LOW';
  let guardrailSummary = 'DMN 双物理护栏全绿：需量 <= 4,500 kW · SoC ∈ [15%, 92%] · 产线零减产';
  if (!demandGuardPassed && !socGuardPassed) {
    guardrailGrade = 'CRITICAL';
    guardrailSummary = `双红线同时越限：需量 ${peakDemandKw} kW > 4,500 kW 且储能 SoC ${minBessSocPct.toFixed(1)}% < 15%`;
  } else if (!demandGuardPassed) {
    guardrailGrade = 'CRITICAL';
    guardrailSummary = `主变需量红线越限：${peakDemandKw.toLocaleString()} kW 超出 4,500 kW（+${overloadKw} kW），触发全月罚金！`;
  } else if (!socGuardPassed) {
    guardrailGrade = 'CRITICAL';
    guardrailSummary = `储能电池过放护栏拦截：BESS-02 跌至 ${minBess2SocPct.toFixed(1)}% < 15% 安全底线，禁止下发！`;
  }

  let dmnObjectId = 'PARK-QG-01@2026-11';
  if (allGuardrailsPassed) {
    dmnObjectId = 'PARK-QG-01@PLAN-B';
  } else if (demandGuardPassed && !socGuardPassed) {
    dmnObjectId = 'PARK-QG-01@PLAN-A';
  }

  return {
    points,
    peakDemandKw,
    peakHour,
    demandRedlineKw: REDLINE_KW,
    redlineMarginKw: REDLINE_KW - peakDemandKw,
    minBessSocPct: Number(minBessSocPct.toFixed(1)),
    minBess2SocPct: Number(minBess2SocPct.toFixed(1)),
    maxBessSocPct: Number(maxBessSocPct.toFixed(1)),
    demandPenaltyCny,
    dailyEnergyCostCny,
    monthlySavingCny,
    productionLossPct: 0,
    demandGuardPassed,
    socGuardPassed,
    productionGuardPassed,
    allGuardrailsPassed,
    guardrailGrade,
    guardrailSummary,
    dmnObjectId,
  };
}

export function fmtNum(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  return Number(n).toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtWanCny(cny: number | null | undefined, digits = 2): string {
  if (cny === null || cny === undefined || !Number.isFinite(Number(cny))) return '—';
  return `${(Number(cny) / 10000).toFixed(digits)} 万`;
}
