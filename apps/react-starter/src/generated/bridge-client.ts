import type { TckEquipment, TckEquipmentWhereInput, TckEquipmentFieldName } from "./TckEquipment.js";
import type { TckWorkOrder, TckWorkOrderWhereInput, TckWorkOrderFieldName } from "./TckWorkOrder.js";
import type { OntologyActionInputMap } from "./action-inputs.js";
import type { CalcEquipmentRiskScoreInput, CalcEquipmentRiskScoreOutput, SimulateLineRebalanceInput } from "./function-types.js";
export interface BridgeTypedQueryOptions<TWhere, TField extends string = string> {
  where?: TWhere | Record<string, unknown>;
  select?: TField[];
  orderBy?: Array<{ field?: TField; propertyApiName?: TField; direction?: 'ASC' | 'DESC' | 'asc' | 'desc' }>;
  page?: number;
  pageSize?: number;
  countTotal?: boolean;
  cursor?: string;
  keyword?: string;
  timeRange?: Record<string, unknown>;
  semanticSearch?: Record<string, unknown>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface BridgeTypedAggregateOptions<TWhere, TField extends string = string> {
  where?: TWhere | Record<string, unknown>;
  groupBy?: Array<TField | { field?: TField; propertyApiName?: TField; timeGranularity?: string; alias?: string; fillGaps?: boolean }>;
  metrics: Array<{ metricApiName?: string; field?: TField; propertyApiName?: TField; operator?: string; op?: string; alias?: string }>;
  having?: Record<string, unknown>;
  orderBy?: Array<{ field?: TField | string; propertyApiName?: TField | string; direction?: 'ASC' | 'DESC' | 'asc' | 'desc' }>;
  limit?: number;
  timeRange?: Record<string, unknown>;
  signal?: AbortSignal;
}

export interface BridgeTypedFacetOptions<TWhere, TField extends string = string> {
  where?: TWhere | Record<string, unknown>;
  facets: Array<{ propertyApiName: TField; limit?: number; sortBy?: 'COUNT_DESC' | 'VALUE_ASC' | 'VALUE_DESC' }>;
  signal?: AbortSignal;
}

export interface BridgeTypedTraverseOptions<TLink extends string = string> {
  primaryKey: string;
  linkName?: TLink;
  relationPath?: Array<TLink | string>;
  maxDepth?: number;
  limit?: number;
  signal?: AbortSignal;
}

export interface BridgeTypedMetricOptions<TWhere, TField extends string = string> {
  where?: TWhere | Record<string, unknown>;
  groupBy?: Array<TField | { field?: TField; propertyApiName?: TField; timeGranularity?: string; alias?: string }>;
  having?: Record<string, unknown>;
  orderBy?: Array<{ field?: TField | string; propertyApiName?: TField | string; direction?: 'ASC' | 'DESC' | 'asc' | 'desc' }>;
  limit?: number;
  timeRange?: Record<string, unknown>;
  timeCompare?: Array<'YOY' | 'MOM' | 'WOW'>;
  metricType?: string;
  alias?: string;
  signal?: AbortSignal;
}

export interface BridgeActionCallOptions {
  primaryKeyValue?: string;
  primaryKeyValues?: string[];
  idempotencyKey?: string;
  purpose?: string;
  stage?: boolean;
}

export type BridgeActionHandle<TInput> = ((
  input: TInput,
  options?: BridgeActionCallOptions,
) => Promise<Record<string, unknown>>) & {
  readonly apiName: string;
  execute: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => Promise<Record<string, unknown>>;
  stage: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => Promise<Record<string, unknown>>;
  dryRun: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => Promise<Record<string, unknown>>;
  validate: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => Promise<Record<string, unknown>>;
};

export interface BridgeTransportLike {
  readonly mode?: string;
  query<T = Record<string, unknown>>(objectName: string, options?: Record<string, unknown>): Promise<{ records: T[]; total: number; page: number; pageSize: number; maskedProperties: Record<string, string>; warnings?: string[]; traceId?: string }>;
  aggregate?<T = Record<string, unknown>>(objectName: string, options: Record<string, unknown>): Promise<{ records: T[]; maskedProperties: Record<string, string>; warnings?: string[]; traceId?: string }>;
  facets?(objectName: string, options: Record<string, unknown>): Promise<Record<string, unknown>>;
  traverse?(objectName: string, options: Record<string, unknown>): Promise<Record<string, unknown>>;
  queryMetric<T = Record<string, unknown>>(objectName: string, metricApiName: string, options?: Record<string, unknown>): Promise<{ value: number | null; rows: T[]; maskedProperties: Record<string, string>; warnings?: string[]; traceId?: string }>;
  queryTimeSeries?(objectName: string, propertyApiName: string, options?: Record<string, unknown>): Promise<{ objectName: string; propertyApiName: string; totalPoints: number; truncated: boolean; series: Array<{ seriesKey: string; summary?: Record<string, unknown>; points: Array<{ timestamp: string; value: unknown; extra?: Record<string, unknown> }> }>; traceId?: string }>;
  simulate<T = Record<string, unknown>>(options: Record<string, unknown>): Promise<T>;
  reasoning?: {
    attribute<T = Record<string, unknown>>(params: Record<string, unknown>): Promise<T>;
    breakdown<T = Record<string, unknown>>(params: Record<string, unknown>): Promise<T>;
    trend<T = Record<string, unknown>>(params: Record<string, unknown>): Promise<T>;
    graph<T = Record<string, unknown>>(params: Record<string, unknown>): Promise<T>;
    impact<T = Record<string, unknown>>(params: Record<string, unknown>): Promise<T>;
  };
  evaluateDecision(modelApiName: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
  runFunction?(functionApiName: string, inputOrOptions?: Record<string, unknown>): Promise<{ result: unknown; traceId?: string }>;
  runFunctionAsync?(functionApiName: string, inputOrOptions?: Record<string, unknown>): Promise<Record<string, unknown>>;
  getFunctionRun?(runId: string): Promise<Record<string, unknown>>;
  simulateFunction?<T = Record<string, unknown>>(functionApiName: string, options?: Record<string, unknown>): Promise<T>;
  diagnoseFunction?<T = Record<string, unknown>>(functionApiName: string, options?: Record<string, unknown>): Promise<T>;
  getMyPermissions?(): Promise<{ workspaceId?: string; permissions: Record<string, Record<string, string[]>>; globalRoles: string[]; traceId?: string }>;
  runAction(objectName: string, actionName: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
  stageAction(objectName: string, actionName: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
  dryRunAction?(objectName: string, actionName: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
  validateAction?(objectName: string, actionName: string, options?: Record<string, unknown>): Promise<Record<string, unknown>>;
  stageActionPlan(options: Record<string, unknown>): Promise<Record<string, unknown>>;
  exportChangeOrder(options: Record<string, unknown>): Promise<Record<string, unknown>>;
}

export function resolveDefaultBridge(): BridgeTransportLike {
  const g = typeof window !== 'undefined' ? (window as unknown as { loambase?: BridgeTransportLike }).loambase : undefined;
  if (!g) {
    throw new Error('window.loambase is not initialized. Run inside Loambase host or osdk app dev.');
  }
  return g;
}

function makeBridgeActionHandle<TInput>(
  getTr: () => BridgeTransportLike,
  objectName: string,
  actionName: string,
): BridgeActionHandle<TInput> {
  const fn = (input: TInput, options?: BridgeActionCallOptions) =>
    options?.stage
      ? getTr().stageAction(objectName, actionName, { ...options, input })
      : getTr().runAction(objectName, actionName, { ...options, input });
  return Object.assign(fn, {
    apiName: actionName,
    execute: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) =>
      getTr().runAction(objectName, actionName, { ...options, input }),
    stage: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) =>
      getTr().stageAction(objectName, actionName, { ...options, input }),
    dryRun: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => {
      const t = getTr();
      if (t.dryRunAction) return t.dryRunAction(objectName, actionName, { ...options, input });
      return t.runAction(objectName, actionName, { ...options, input, dryRun: true });
    },
    validate: (input: TInput, options?: Omit<BridgeActionCallOptions, 'stage'>) => {
      const t = getTr();
      if (t.validateAction) return t.validateAction(objectName, actionName, { ...options, input });
      if (t.dryRunAction) return t.dryRunAction(objectName, actionName, { ...options, input });
      return t.runAction(objectName, actionName, { ...options, input, dryRun: true });
    },
  });
}

function invokeBridgeFunction<TOutput = unknown, TInput extends object = object>(tr: BridgeTransportLike, apiName: string, input: TInput = {} as TInput): Promise<{ result: TOutput; traceId?: string }> {
  if (!tr.runFunction) throw new Error('Current transport does not support runFunction');
  const payload = input as unknown as Record<string, unknown>;
  return (tr.mode === 'host' || tr.mode === 'dev-proxy'
    ? tr.runFunction(apiName, { input: payload })
    : tr.runFunction(apiName, payload)) as Promise<{ result: TOutput; traceId?: string }>;
}

function invokeBridgeFunctionAsync<TInput extends object = object>(tr: BridgeTransportLike, apiName: string, input: TInput = {} as TInput) {
  if (!tr.runFunctionAsync) throw new Error('Current transport does not support runFunctionAsync');
  const payload = input as unknown as Record<string, unknown>;
  return tr.mode === 'host' || tr.mode === 'dev-proxy'
    ? tr.runFunctionAsync(apiName, { input: payload })
    : tr.runFunctionAsync(apiName, payload);
}

function invokeBridgeFunctionSimulate<T = Record<string, unknown>, TInput extends object = object>(tr: BridgeTransportLike, apiName: string, params: TInput = {} as TInput, extra?: Record<string, unknown>) {
  const payload = params as unknown as Record<string, unknown>;
  if (tr.simulateFunction) return tr.simulateFunction<T>(apiName, { params: payload, ...extra });
  return tr.simulate<T>({ mode: 'operator', operatorId: apiName, params: payload, ...extra });
}

function invokeBridgeFunctionDiagnose<T = Record<string, unknown>, TInput extends object = object>(tr: BridgeTransportLike, apiName: string, params: TInput = {} as TInput, extra?: Record<string, unknown>) {
  if (!tr.diagnoseFunction) throw new Error('Current transport does not support diagnoseFunction');
  const payload = params as unknown as Record<string, unknown>;
  return tr.diagnoseFunction<T>(apiName, { params: payload, ...extra });
}

export function createTypedBridgeClient(transport?: BridgeTransportLike) {
  const tr = () => transport ?? resolveDefaultBridge();
  return {
    objects: {
      tckEquipment: {
        objectName: "tck_equipment" as const,
        query: (options?: BridgeTypedQueryOptions<TckEquipmentWhereInput, TckEquipmentFieldName>) => tr().query<TckEquipment>("tck_equipment", options as Record<string, unknown> | undefined),
        aggregate: <TRow = Record<string, unknown>>(options: BridgeTypedAggregateOptions<TckEquipmentWhereInput, TckEquipmentFieldName>) => {
          const t = tr();
          if (!t.aggregate) throw new Error('Current transport does not support aggregate');
          return t.aggregate<TRow>("tck_equipment", options as unknown as Record<string, unknown>);
        },
        facets: (options: BridgeTypedFacetOptions<TckEquipmentWhereInput, TckEquipmentFieldName>) => {
          const t = tr();
          if (!t.facets) throw new Error('Current transport does not support facets');
          return t.facets("tck_equipment", options as unknown as Record<string, unknown>);
        },
        traverse: (options: BridgeTypedTraverseOptions<"equipment_work_orders">) => {
          const t = tr();
          if (!t.traverse) throw new Error('Current transport does not support traverse');
          return t.traverse("tck_equipment", options as unknown as Record<string, unknown>);
        },
        timeseries: {
          spindleTempTs: (options?: { primaryKeys?: string[]; startTime?: string; endTime?: string; filters?: Record<string, unknown>; includeExtraColumns?: boolean; maxPoints?: number }) => {
            const t = tr();
            if (!t.queryTimeSeries) throw new Error('Current transport does not support queryTimeSeries');
            return t.queryTimeSeries("tck_equipment", "spindle_temp_ts", options);
          },
        },
        metrics: {
          totalAssetValue: (options?: BridgeTypedMetricOptions<TckEquipmentWhereInput, TckEquipmentFieldName>) => tr().queryMetric("tck_equipment", "total_asset_value", { metricType: "BASE", ...(options as Record<string, unknown> | undefined) }),
          avgOeePct: (options?: BridgeTypedMetricOptions<TckEquipmentWhereInput, TckEquipmentFieldName>) => tr().queryMetric("tck_equipment", "avg_oee_pct", { metricType: "DERIVED", ...(options as Record<string, unknown> | undefined) }),
        },
        actions: {
          dispatchMaintenance: makeBridgeActionHandle<OntologyActionInputMap["tck_equipment.dispatch_maintenance"]>(tr, "tck_equipment", "dispatch_maintenance"),
          batchMarkStatus: makeBridgeActionHandle<OntologyActionInputMap["tck_equipment.batch_mark_status"]>(tr, "tck_equipment", "batch_mark_status"),
        },
        functions: {
          calcEquipmentRiskScore: {
            apiName: "calc_equipment_risk_score" as const,
            execute: (input: CalcEquipmentRiskScoreInput) => invokeBridgeFunction<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreInput>(tr(), "calc_equipment_risk_score", input),
            executeAsync: (input: CalcEquipmentRiskScoreInput) => invokeBridgeFunctionAsync<CalcEquipmentRiskScoreInput>(tr(), "calc_equipment_risk_score", input),
          },
        },
      },
      tckWorkOrder: {
        objectName: "tck_work_order" as const,
        query: (options?: BridgeTypedQueryOptions<TckWorkOrderWhereInput, TckWorkOrderFieldName>) => tr().query<TckWorkOrder>("tck_work_order", options as Record<string, unknown> | undefined),
        aggregate: <TRow = Record<string, unknown>>(options: BridgeTypedAggregateOptions<TckWorkOrderWhereInput, TckWorkOrderFieldName>) => {
          const t = tr();
          if (!t.aggregate) throw new Error('Current transport does not support aggregate');
          return t.aggregate<TRow>("tck_work_order", options as unknown as Record<string, unknown>);
        },
        facets: (options: BridgeTypedFacetOptions<TckWorkOrderWhereInput, TckWorkOrderFieldName>) => {
          const t = tr();
          if (!t.facets) throw new Error('Current transport does not support facets');
          return t.facets("tck_work_order", options as unknown as Record<string, unknown>);
        },
        traverse: (options: BridgeTypedTraverseOptions<string>) => {
          const t = tr();
          if (!t.traverse) throw new Error('Current transport does not support traverse');
          return t.traverse("tck_work_order", options as unknown as Record<string, unknown>);
        },
      },
    },
    functions: {
      calcEquipmentRiskScore: {
        apiName: "calc_equipment_risk_score" as const,
        execute: (input: CalcEquipmentRiskScoreInput) => invokeBridgeFunction<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreInput>(tr(), "calc_equipment_risk_score", input),
        executeAsync: (input: CalcEquipmentRiskScoreInput) => invokeBridgeFunctionAsync<CalcEquipmentRiskScoreInput>(tr(), "calc_equipment_risk_score", input),
      },
      simulateLineRebalance: {
        apiName: "simulate_line_rebalance" as const,
        execute: (input?: SimulateLineRebalanceInput) => invokeBridgeFunction<unknown, SimulateLineRebalanceInput>(tr(), "simulate_line_rebalance", input),
        executeAsync: (input?: SimulateLineRebalanceInput) => invokeBridgeFunctionAsync<SimulateLineRebalanceInput>(tr(), "simulate_line_rebalance", input),
        simulate: <T = Record<string, unknown>>(params?: SimulateLineRebalanceInput, extra?: Record<string, unknown>) => invokeBridgeFunctionSimulate<T, SimulateLineRebalanceInput>(tr(), "simulate_line_rebalance", params, extra),
      },
    },
    runFunction: <TOutput = unknown, TInput extends object = object>(apiName: string, input?: TInput) => invokeBridgeFunction<TOutput, TInput>(tr(), apiName, input),
    runFunctionAsync: <TInput extends object = object>(apiName: string, input?: TInput) => invokeBridgeFunctionAsync<TInput>(tr(), apiName, input),
    simulateFunction: <T = Record<string, unknown>, TInput extends object = object>(apiName: string, params?: TInput, extra?: Record<string, unknown>) => invokeBridgeFunctionSimulate<T, TInput>(tr(), apiName, params, extra),
    diagnoseFunction: <T = Record<string, unknown>, TInput extends object = object>(apiName: string, params?: TInput, extra?: Record<string, unknown>) => invokeBridgeFunctionDiagnose<T, TInput>(tr(), apiName, params, extra),
    getFunctionRun: (runId: string) => {
      const t = tr();
      if (!t.getFunctionRun) throw new Error('Current transport does not support getFunctionRun');
      return t.getFunctionRun(runId);
    },
    reasoning: {
      attribute: <T = Record<string, unknown>>(params: Record<string, unknown>) => { const t = tr(); if (!t.reasoning?.attribute) throw new Error('Bridge/Transport does not support reasoning.attribute'); return t.reasoning.attribute<T>(params); },
      breakdown: <T = Record<string, unknown>>(params: Record<string, unknown>) => { const t = tr(); if (!t.reasoning?.breakdown) throw new Error('Bridge/Transport does not support reasoning.breakdown'); return t.reasoning.breakdown<T>(params); },
      trend: <T = Record<string, unknown>>(params: Record<string, unknown>) => { const t = tr(); if (!t.reasoning?.trend) throw new Error('Bridge/Transport does not support reasoning.trend'); return t.reasoning.trend<T>(params); },
      graph: <T = Record<string, unknown>>(params: Record<string, unknown>) => { const t = tr(); if (!t.reasoning?.graph) throw new Error('Bridge/Transport does not support reasoning.graph'); return t.reasoning.graph<T>(params); },
      impact: <T = Record<string, unknown>>(params: Record<string, unknown>) => { const t = tr(); if (!t.reasoning?.impact) throw new Error('Bridge/Transport does not support reasoning.impact'); return t.reasoning.impact<T>(params); },
    },
    getMyPermissions: () => {
      const t = tr();
      if (!t.getMyPermissions) throw new Error('Current transport does not support getMyPermissions');
      return t.getMyPermissions();
    },
    simulateOperator: <T = Record<string, unknown>>(operatorId: string, params: Record<string, unknown>, extra?: Record<string, unknown>) =>
      tr().simulate<T>({ mode: 'operator', operatorId, params, ...extra }),
    simulateActionPlan: <T = Record<string, unknown>>(payload: Record<string, unknown>) =>
      tr().simulate<T>({ mode: 'action_plan', ...payload }),
    evaluateDecision: (modelApiName: string, options?: Record<string, unknown>) =>
      tr().evaluateDecision(modelApiName, options),
    stageActionPlan: (options: Record<string, unknown>) =>
      tr().stageActionPlan(options),
    exportChangeOrder: (options: Record<string, unknown>) =>
      tr().exportChangeOrder(options),
  };
}
