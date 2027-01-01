import { RuntimeRepository, type RuntimeObject, RuntimeQuery, isFilterCondition, type OntologyClient, type ActionExecuteOptions, type ActionResult, type BatchDeleteOptions, type BatchWriteOptions, type BatchWriteResult, type DeleteOptions, type FilterCondition, type MetricEvaluationOptions, type MetricResult, type MutationOptions, type MutationResult, type PrimaryKey, type PageResult, type QueryOperator, type RuntimeCallOptions, type TimeSeriesQueryOptions, type TimeSeriesQueryResult, type FunctionRunHandle } from "@loambase/osdk-runtime";
import { type TckEquipment, type TckEquipmentCreateInput, type TckEquipmentUpdateInput, type TckEquipmentUpsertInput, type TckEquipmentWhereFieldMap, type TckEquipmentWhereInput, TckEquipmentFields, TckEquipmentObject } from "./TckEquipment.js";
import type { TckEquipmentBatchMarkStatusInput } from "./action-inputs.js";
import type { CalcEquipmentRiskScoreParams, CalcEquipmentRiskScoreOutput } from "./function-types.js";
import { type TckWorkOrder, TckWorkOrderObject } from "./TckWorkOrder.js";
import { TckWorkOrderQuery } from "./TckWorkOrderRepository.js";

/**
 * 产线设备台账 仓储 (tck_equipment)
 * 跨语言 OSDK 契约标准对象（覆盖全部 16 种物理类型、Enum/Derived、全部 15 种内置系统 ValueType 与自定义物理量纲 ValueType）
 */
export class TckEquipmentRepository extends RuntimeRepository<TckEquipment> {
    constructor(client: OntologyClient) {
        super(client, "tck_equipment");
    }

    #wrap(obj: RuntimeObject<TckEquipment>): TckEquipmentObject {
        return new TckEquipmentObject(this.client, this.objectTypeName, obj.primaryKey, obj.properties);
    }

    #toWireProps(input: Record<string, unknown>): Record<string, unknown> {
        const out: Record<string, unknown> = {};
        const fieldMap = TckEquipmentFields as Record<string, string>;
        for (const [key, value] of Object.entries(input)) {
          if (value === undefined) continue;
          out[fieldMap[key] ?? key] = value;
        }

        return out;
    }

    query(): TckEquipmentQuery {
        return new TckEquipmentQuery(this.client, this.objectTypeName, (obj) => this.#wrap(obj));
    }

    async get(primaryKey: PrimaryKey): Promise<TckEquipmentObject> {
        return this.#wrap(await super.get(primaryKey));
    }

    async create(properties: TckEquipmentCreateInput, options?: MutationOptions): Promise<TckEquipmentObject> {
        return this.#wrap(await super.create(this.#toWireProps(properties as Record<string, unknown>), options));
    }

    async update(primaryKey: PrimaryKey, changes: TckEquipmentUpdateInput, options?: MutationOptions): Promise<TckEquipmentObject> {
        return this.#wrap(await super.update(primaryKey, this.#toWireProps(changes as Record<string, unknown>), options));
    }

    async upsert(properties: TckEquipmentUpsertInput, options?: MutationOptions): Promise<TckEquipmentObject> {
        return this.#wrap(await super.upsert(this.#toWireProps(properties as Record<string, unknown>), options));
    }

    async delete(primaryKey: PrimaryKey, options?: DeleteOptions): Promise<void> {
        return super.delete(primaryKey, options);
    }

    async batchCreate(items: TckEquipmentCreateInput[], options?: BatchWriteOptions): Promise<BatchWriteResult<TckEquipment>> {
        return super.batchCreate(items.map((item) => this.#toWireProps(item as Record<string, unknown>)), options);
    }

    async batchUpsert(items: TckEquipmentUpsertInput[], options?: BatchWriteOptions): Promise<BatchWriteResult<TckEquipment>> {
        return super.batchUpsert(items.map((item) => this.#toWireProps(item as Record<string, unknown>)), options);
    }

    async batchUpdate(items: Array<{ primaryKey: PrimaryKey; changes: TckEquipmentUpdateInput }>, options?: BatchWriteOptions): Promise<BatchWriteResult<TckEquipment>> {
        return super.batchUpdate(items.map(({ primaryKey, changes }) => ({ primaryKey, changes: this.#toWireProps(changes as Record<string, unknown>) })), options);
    }

    async batchDelete(primaryKeys: PrimaryKey[], options?: BatchDeleteOptions): Promise<BatchWriteResult<TckEquipment>> {
        return super.batchDelete(primaryKeys, options);
    }

    async findMany(primaryKeys: PrimaryKey[]): Promise<PageResult<TckEquipmentObject>> {
        const page = await super.findMany(primaryKeys);
        return { ...page, data: page.data.map((obj) => this.#wrap(obj)) };
    }

    /**
     * 建立关联：关联维保工单 (equipment_work_orders)
     * -> tck_work_order
     */
    async linkEquipmentWorkOrders(sourcePrimaryKey: PrimaryKey, targetPrimaryKey: PrimaryKey, options?: RuntimeCallOptions): Promise<MutationResult> {
        return this.link(sourcePrimaryKey, "equipment_work_orders", targetPrimaryKey, options);
    }

    /**
     * 解除关联：关联维保工单 (equipment_work_orders)
     * -x- tck_work_order
     */
    async unlinkEquipmentWorkOrders(sourcePrimaryKey: PrimaryKey, targetPrimaryKey: PrimaryKey, options?: RuntimeCallOptions): Promise<MutationResult> {
        return this.unlink(sourcePrimaryKey, "equipment_work_orders", targetPrimaryKey, options);
    }

    /**
     * 资产总价值 (total_asset_value)
     * unit=¥
     */
    async totalAssetValue(options?: Omit<MetricEvaluationOptions, 'objectTypeName'>): Promise<MetricResult> {
        return this.client.metric.evaluate("total_asset_value", { ...options, objectTypeName: this.objectTypeName });
    }

    /**
     * 平均 OEE (avg_oee_pct)
     * unit=%
     */
    async avgOeePct(options?: Omit<MetricEvaluationOptions, 'objectTypeName'>): Promise<MetricResult> {
        return this.client.metric.evaluate("avg_oee_pct", { ...options, objectTypeName: this.objectTypeName });
    }

    /**
     * 批量变更设备状态 (batch_mark_status)
     * binding=MULTI_INSTANCE
     */
    async batchMarkStatus(primaryKeys: PrimaryKey[], parameters?: TckEquipmentBatchMarkStatusInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.execute("batch_mark_status", parameters ?? {}, { ...options, onObjects: { objectTypeName: this.objectTypeName, primaryKeys } });
    }

    /**
     * 校验：批量变更设备状态 (batch_mark_status)
     * binding=MULTI_INSTANCE
     */
    async validateBatchMarkStatus(primaryKeys: PrimaryKey[], parameters?: TckEquipmentBatchMarkStatusInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.validate("batch_mark_status", parameters ?? {}, { ...options, onObjects: { objectTypeName: this.objectTypeName, primaryKeys } });
    }

    /**
     * 预演：批量变更设备状态 (batch_mark_status)
     * binding=MULTI_INSTANCE
     */
    async dryRunBatchMarkStatus(primaryKeys: PrimaryKey[], parameters?: TckEquipmentBatchMarkStatusInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.dryRun("batch_mark_status", parameters ?? {}, { ...options, onObjects: { objectTypeName: this.objectTypeName, primaryKeys } });
    }

    /**
     * 暂存：批量变更设备状态 (batch_mark_status)
     * binding=MULTI_INSTANCE
     */
    async stageBatchMarkStatus(primaryKeys: PrimaryKey[], parameters?: TckEquipmentBatchMarkStatusInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.stage("batch_mark_status", parameters ?? {}, { ...options, onObjects: { objectTypeName: this.objectTypeName, primaryKeys } });
    }

    /** 主轴温度曲线 时序查询 (spindle_temp_ts) */
    async querySpindleTempTs(options?: TimeSeriesQueryOptions): Promise<TimeSeriesQueryResult> {
        return this.client.timeseries.query(this.objectTypeName, "spindle_temp_ts", options);
    }

    /**
     * 计算设备综合风险分 (calc_equipment_risk_score)
     * scope=OBJECT
     */
    async calcEquipmentRiskScore(primaryKey: PrimaryKey, params?: CalcEquipmentRiskScoreParams, options?: RuntimeCallOptions): Promise<CalcEquipmentRiskScoreOutput> {
        const res = await this.client.functions.executeOnObject<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreParams>(
          this.objectTypeName,
          primaryKey,
          "calc_equipment_risk_score",
          params ?? ({} as CalcEquipmentRiskScoreParams),
          options,
        );
        return res.result;
    }

    /**
     * 异步执行：计算设备综合风险分 (calc_equipment_risk_score)
     * scope=OBJECT
     */
    async calcEquipmentRiskScoreAsync(primaryKey: PrimaryKey, params?: CalcEquipmentRiskScoreParams, options?: RuntimeCallOptions): Promise<FunctionRunHandle> {
        return this.client.functions.executeOnObjectAsync<CalcEquipmentRiskScoreParams>(
          this.objectTypeName,
          primaryKey,
          "calc_equipment_risk_score",
          params ?? ({} as CalcEquipmentRiskScoreParams),
          options,
        );
    }
}

export class TckEquipmentQuery extends RuntimeQuery<TckEquipment, TckEquipmentWhereFieldMap> {
    constructor(client: OntologyClient, objectTypeName: string, wrap: (obj: RuntimeObject<TckEquipment>) => TckEquipmentObject) {
        super(client, objectTypeName, TckEquipmentFields);
        (this as any).wrap = wrap;
    }

    where(where: TckEquipmentWhereInput): this;
    where(condition: FilterCondition): this;
    where<K extends Extract<keyof TckEquipment, string>>(field: K, operator: QueryOperator, value?: TckEquipment[K] | ReadonlyArray<TckEquipment[K]> | unknown): this;
    where(field: string, operator: QueryOperator, value?: unknown): this;
    where(fieldOrWhere: string | FilterCondition | TckEquipmentWhereInput, operator?: QueryOperator, value?: unknown): this {
        if (typeof fieldOrWhere === 'string') {
          return super.where(fieldOrWhere, operator!, value);
        }

        if (isFilterCondition(fieldOrWhere)) {
          return super.where(fieldOrWhere);
        }

        return super.where(fieldOrWhere);
    }

    clone(): TckEquipmentQuery {
        return new TckEquipmentQuery(this.client, this.objectTypeName, (this as any).wrap).copyStateFrom(this);
    }

    async execute(): Promise<PageResult<TckEquipmentObject>> {
        const page = await super.execute();
        return { ...page, data: page.data.map((obj) => (this as any).wrap(obj)) };
    }

    async first(): Promise<TckEquipmentObject | undefined> {
        const page = await this.clone().limit(1).execute();
        return page.data[0];
    }

    async toArray(): Promise<TckEquipmentObject[]> {
        const page = await this.execute();
        return page.data;
    }

    async *iterate(pageSize: number = 200): AsyncIterable<TckEquipmentObject> {
        for await (const obj of super.iterate(pageSize)) {
          yield (this as any).wrap(obj);
        }
    }

    /** 沿关系 关联维保工单 (equipment_work_orders) 关联搜索 tck_work_order */
    async searchAroundEquipmentWorkOrders(): Promise<TckWorkOrderQuery> {
        const targetBase = await this.searchAround<TckWorkOrder>(
          "equipment_work_orders",
          "tck_work_order",
          "wo_id",
        );
        return new TckWorkOrderQuery(
          this.client,
          "tck_work_order",
          (obj) => new TckWorkOrderObject(this.client, obj.objectTypeName, obj.primaryKey, obj.properties),
        ).copyStateFrom(targetBase);
    }
}
