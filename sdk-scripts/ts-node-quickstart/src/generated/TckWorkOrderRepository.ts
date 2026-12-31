import { RuntimeRepository, type RuntimeObject, RuntimeQuery, type OntologyClient, type ActionExecuteOptions, type ActionResult, type MetricEvaluationOptions, type MetricResult, type PrimaryKey, type PageResult } from "@loambase/osdk-runtime";
import { type TckWorkOrder, TckWorkOrderObject } from "./TckWorkOrder.js";

/**
 * 维保工单 仓储 (tck_work_order)
 * 关联设备维保工单（覆盖 1:N 遍历、sys.duration_min 时长换算与自定义受控枚举 ValueType）
 */
export class TckWorkOrderRepository extends RuntimeRepository<TckWorkOrder> {
    constructor(client: OntologyClient) {
        super(client, "tck_work_order");
    }

    #wrap(obj: RuntimeObject<TckWorkOrder>): TckWorkOrderObject {
        return new TckWorkOrderObject(this.client, this.objectTypeName, obj.primaryKey, obj.properties);
    }

    query(): TckWorkOrderQuery {
        return new TckWorkOrderQuery(this.client, this.objectTypeName, (obj) => this.#wrap(obj));
    }

    async get(primaryKey: PrimaryKey): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.get(primaryKey));
    }

    async create(properties: Omit<TckWorkOrder, "woId"> & { woId?: PrimaryKey }): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.create(properties));
    }

    async update(primaryKey: PrimaryKey, changes: Partial<TckWorkOrder>): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.update(primaryKey, changes));
    }

    async upsert(properties: TckWorkOrder & { woId: PrimaryKey }): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.upsert(properties));
    }

    async findMany(primaryKeys: PrimaryKey[]): Promise<PageResult<TckWorkOrderObject>> {
        const page = await super.findMany(primaryKeys);
        return { ...page, data: page.data.map((obj) => this.#wrap(obj)) };
    }
}

export class TckWorkOrderQuery extends RuntimeQuery<TckWorkOrder> {
    constructor(client: OntologyClient, objectTypeName: string, wrap: (obj: RuntimeObject<TckWorkOrder>) => TckWorkOrderObject) {
        super(client, objectTypeName);
        (this as any).wrap = wrap;
    }

    async execute(): Promise<PageResult<TckWorkOrderObject>> {
        const page = await super.execute();
        return { ...page, data: page.data.map((obj) => (this as any).wrap(obj)) };
    }

    async first(): Promise<TckWorkOrderObject | undefined> {
        const page = await this.limit(1).execute();
        return page.data[0];
    }

    async toArray(): Promise<TckWorkOrderObject[]> {
        const page = await this.execute();
        return page.data;
    }
}
