import { RuntimeRepository, type RuntimeObject, RuntimeQuery, type OntologyClient, type ActionExecuteOptions, type ActionResult, type MetricEvaluationOptions, type MetricResult, type PrimaryKey, type PageResult, type TimeSeriesQueryOptions, type TimeSeriesQueryResult } from "@loambase/osdk-runtime";
import { type TckEquipment, TckEquipmentObject } from "./TckEquipment.js";
import type { TckEquipmentBatchMarkStatusInput } from "./action-inputs.js";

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

    query(): TckEquipmentQuery {
        return new TckEquipmentQuery(this.client, this.objectTypeName, (obj) => this.#wrap(obj));
    }

    async get(primaryKey: PrimaryKey): Promise<TckEquipmentObject> {
        return this.#wrap(await super.get(primaryKey));
    }

    async create(properties: Omit<TckEquipment, "equipId"> & { equipId?: PrimaryKey }): Promise<TckEquipmentObject> {
        return this.#wrap(await super.create(properties));
    }

    async update(primaryKey: PrimaryKey, changes: Partial<TckEquipment>): Promise<TckEquipmentObject> {
        return this.#wrap(await super.update(primaryKey, changes));
    }

    async upsert(properties: TckEquipment & { equipId: PrimaryKey }): Promise<TckEquipmentObject> {
        return this.#wrap(await super.upsert(properties));
    }

    async findMany(primaryKeys: PrimaryKey[]): Promise<PageResult<TckEquipmentObject>> {
        const page = await super.findMany(primaryKeys);
        return { ...page, data: page.data.map((obj) => this.#wrap(obj)) };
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

    /** 主轴温度曲线 时序查询 (spindle_temp_ts) */
    async querySpindleTempTs(options?: TimeSeriesQueryOptions): Promise<TimeSeriesQueryResult> {
        return this.client.timeseries.query(this.objectTypeName, "spindle_temp_ts", options);
    }
}

export class TckEquipmentQuery extends RuntimeQuery<TckEquipment> {
    constructor(client: OntologyClient, objectTypeName: string, wrap: (obj: RuntimeObject<TckEquipment>) => TckEquipmentObject) {
        super(client, objectTypeName);
        (this as any).wrap = wrap;
    }

    async execute(): Promise<PageResult<TckEquipmentObject>> {
        const page = await super.execute();
        return { ...page, data: page.data.map((obj) => (this as any).wrap(obj)) };
    }

    async first(): Promise<TckEquipmentObject | undefined> {
        const page = await this.limit(1).execute();
        return page.data[0];
    }

    async toArray(): Promise<TckEquipmentObject[]> {
        const page = await this.execute();
        return page.data;
    }
}
