// Auto-generated typed Ontology Function input/output schemas
/** Input payload for 计算设备综合风险分 (calc_equipment_risk_score) */
export interface CalcEquipmentRiskScoreInput {
    equipId: string;
    windowHours?: number;
}

/** Object-scoped params for 计算设备综合风险分 (calc_equipment_risk_score), omitting bound primary key `equipId` */
export interface CalcEquipmentRiskScoreParams {
    windowHours?: number;
}

/** Output payload for 计算设备综合风险分 (calc_equipment_risk_score) */
export interface CalcEquipmentRiskScoreOutput {
    riskScore?: number;
    level?: string;
}

/** Input payload for 产线产能均衡反事实仿真 (simulate_line_rebalance) */
export interface SimulateLineRebalanceInput {
    targetOeePct?: number;
    maxOvertimeHours?: number;
}

/** Ontology Function apiName -> typed input payload map */
export interface OntologyFunctionInputMap {
    "calc_equipment_risk_score": CalcEquipmentRiskScoreInput;
    "simulate_line_rebalance": SimulateLineRebalanceInput;
}

/** Ontology Function apiName -> typed output payload map */
export interface OntologyFunctionOutputMap {
    "calc_equipment_risk_score": CalcEquipmentRiskScoreOutput;
    "simulate_line_rebalance": unknown;
}
