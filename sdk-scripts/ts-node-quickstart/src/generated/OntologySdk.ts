import { OntologyClient, type OntologyClientConfig, type RuntimeCallOptions, type SchemaVerificationResult, RuntimeFunctionClient, type FunctionAsyncWaitOptions, type FunctionRunHandle } from "@loambase/osdk-runtime";
import { TckEquipmentRepository } from "./TckEquipmentRepository.js";
import { TckWorkOrderRepository } from "./TckWorkOrderRepository.js";
import type { CalcEquipmentRiskScoreInput, CalcEquipmentRiskScoreOutput, SimulateLineRebalanceInput } from "./function-types.js";

/** Deterministic 12-char SHA-256 fingerprint of the Ontology schema used to generate this SDK. */
export const SCHEMA_FINGERPRINT = "65326b0211dc";
export class OntologySdkFunctions extends RuntimeFunctionClient {
  readonly calcEquipmentRiskScore = {
    apiName: "calc_equipment_risk_score" as const,
    execute: (input: CalcEquipmentRiskScoreInput, options?: RuntimeCallOptions): Promise<{ result: CalcEquipmentRiskScoreOutput; traceId?: string }> => this.execute<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreInput>("calc_equipment_risk_score", input, options),
    executeAsync: (input: CalcEquipmentRiskScoreInput, options?: RuntimeCallOptions): Promise<FunctionRunHandle> => this.executeAsync<CalcEquipmentRiskScoreInput>("calc_equipment_risk_score", input, options),
    executeAndWait: (input: CalcEquipmentRiskScoreInput, options?: FunctionAsyncWaitOptions): Promise<{ run: FunctionRunHandle; result: CalcEquipmentRiskScoreOutput; traceId?: string }> => this.executeAndWait<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreInput>("calc_equipment_risk_score", input, options),
  };
  readonly simulateLineRebalance = {
    apiName: "simulate_line_rebalance" as const,
    execute: (input?: SimulateLineRebalanceInput, options?: RuntimeCallOptions): Promise<{ result: unknown; traceId?: string }> => this.execute<unknown, SimulateLineRebalanceInput>("simulate_line_rebalance", input, options),
    executeAsync: (input?: SimulateLineRebalanceInput, options?: RuntimeCallOptions): Promise<FunctionRunHandle> => this.executeAsync<SimulateLineRebalanceInput>("simulate_line_rebalance", input, options),
    executeAndWait: (input?: SimulateLineRebalanceInput, options?: FunctionAsyncWaitOptions): Promise<{ run: FunctionRunHandle; result: unknown; traceId?: string }> => this.executeAndWait<unknown, SimulateLineRebalanceInput>("simulate_line_rebalance", input, options),
    simulate: <T = Record<string, unknown>>(params?: SimulateLineRebalanceInput, extra?: { bindingConfig?: Record<string, string>; fieldBindingConfig?: Record<string, string>; evaluateCounterfactualDmn?: boolean; decisionModelApiName?: string; asOf?: string }, options?: RuntimeCallOptions): Promise<T & { traceId?: string }> => this.simulate<T>("simulate_line_rebalance", { params, ...extra }, options),
  };
}

export class OntologySdk extends OntologyClient {
    constructor(config: OntologyClientConfig) {
        super(config);
        this.registerObjectType({ objectTypeName: "tck_equipment", apiName: "tck_equipment", displayName: "产线设备台账", primaryKeyPropertyApiName: "equip_id" });
        this.registerActionType({ actionApiName: "dispatch_maintenance", apiName: "dispatch_maintenance", objectTypeName: "tck_equipment", bindingType: "SINGLE_INSTANCE" });
        this.registerActionType({ actionApiName: "batch_mark_status", apiName: "batch_mark_status", objectTypeName: "tck_equipment", bindingType: "MULTI_INSTANCE" });
        this.registerLinkType({ linkName: "equipment_work_orders", apiName: "equipmentWorkOrders", sourceObjectName: "tck_equipment", targetObjectName: "tck_work_order" });
        this.registerMetricType({ metricApiName: "total_asset_value", apiName: "total_asset_value", objectTypeName: "tck_equipment", propertyApiName: "unit_cost_cny", operator: "SUM", metricType: "BASE" });
        this.registerMetricType({ metricApiName: "avg_oee_pct", apiName: "avg_oee_pct", objectTypeName: "tck_equipment", propertyApiName: "id", operator: "COUNT", metricType: "DERIVED" });
        this.tckEquipment = new TckEquipmentRepository(this);
        this.registerObjectType({ objectTypeName: "tck_work_order", apiName: "tck_work_order", displayName: "维保工单", primaryKeyPropertyApiName: "wo_id" });
        this.tckWorkOrder = new TckWorkOrderRepository(this);
        this._typedFunctions = new OntologySdkFunctions(() => this.getRequestConfig());
    }

    static readonly schemaFingerprint = SCHEMA_FINGERPRINT;

    /** Creates an `OntologySdk` configured from `LOAMBASE_*` environment variables. */
    static fromEnv(overrides?: Partial<OntologyClientConfig>): OntologySdk {
        return new OntologySdk(OntologyClient.resolveConfigFromEnv(overrides));
    }

    /** Verifies the live server ontology schema against this generated SDK's `SCHEMA_FINGERPRINT`. */
    verifySchema(expectedFingerprint: string = SCHEMA_FINGERPRINT, options?: RuntimeCallOptions): Promise<SchemaVerificationResult> {
        return super.verifySchema(expectedFingerprint, options);
    }

    private readonly _typedFunctions: OntologySdkFunctions;

    get functions(): OntologySdkFunctions {
        return this._typedFunctions;
    }

    readonly tckEquipment: TckEquipmentRepository;
    readonly tckWorkOrder: TckWorkOrderRepository;
}
