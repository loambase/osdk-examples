import { RuntimeRepository, type RuntimeObject, RuntimeQuery, isFilterCondition, type OntologyClient, type ActionExecuteOptions, type ActionResult, type BatchDeleteOptions, type BatchWriteOptions, type BatchWriteResult, type DeleteOptions, type FilterCondition, type MetricEvaluationOptions, type MetricResult, type MutationOptions, type MutationResult, type PrimaryKey, type PageResult, type QueryOperator, type RuntimeCallOptions } from "@loambase/osdk-runtime";
import { type TckWorkOrder, type TckWorkOrderCreateInput, type TckWorkOrderUpdateInput, type TckWorkOrderUpsertInput, type TckWorkOrderWhereFieldMap, type TckWorkOrderWhereInput, TckWorkOrderFields, TckWorkOrderObject } from "./TckWorkOrder.js";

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

    #toWireProps(input: Record<string, unknown>): Record<string, unknown> {
        const out: Record<string, unknown> = {};
        const fieldMap = TckWorkOrderFields as Record<string, string>;
        for (const [key, value] of Object.entries(input)) {
          if (value === undefined) continue;
          out[fieldMap[key] ?? key] = value;
        }

        return out;
    }

    query(): TckWorkOrderQuery {
        return new TckWorkOrderQuery(this.client, this.objectTypeName, (obj) => this.#wrap(obj));
    }

    async get(primaryKey: PrimaryKey): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.get(primaryKey));
    }

    async create(properties: TckWorkOrderCreateInput, options?: MutationOptions): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.create(this.#toWireProps(properties as Record<string, unknown>), options));
    }

    async update(primaryKey: PrimaryKey, changes: TckWorkOrderUpdateInput, options?: MutationOptions): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.update(primaryKey, this.#toWireProps(changes as Record<string, unknown>), options));
    }

    async upsert(properties: TckWorkOrderUpsertInput, options?: MutationOptions): Promise<TckWorkOrderObject> {
        return this.#wrap(await super.upsert(this.#toWireProps(properties as Record<string, unknown>), options));
    }

    async delete(primaryKey: PrimaryKey, options?: DeleteOptions): Promise<void> {
        return super.delete(primaryKey, options);
    }

    async batchCreate(items: TckWorkOrderCreateInput[], options?: BatchWriteOptions): Promise<BatchWriteResult<TckWorkOrder>> {
        return super.batchCreate(items.map((item) => this.#toWireProps(item as Record<string, unknown>)), options);
    }

    async batchUpsert(items: TckWorkOrderUpsertInput[], options?: BatchWriteOptions): Promise<BatchWriteResult<TckWorkOrder>> {
        return super.batchUpsert(items.map((item) => this.#toWireProps(item as Record<string, unknown>)), options);
    }

    async batchUpdate(items: Array<{ primaryKey: PrimaryKey; changes: TckWorkOrderUpdateInput }>, options?: BatchWriteOptions): Promise<BatchWriteResult<TckWorkOrder>> {
        return super.batchUpdate(items.map(({ primaryKey, changes }) => ({ primaryKey, changes: this.#toWireProps(changes as Record<string, unknown>) })), options);
    }

    async batchDelete(primaryKeys: PrimaryKey[], options?: BatchDeleteOptions): Promise<BatchWriteResult<TckWorkOrder>> {
        return super.batchDelete(primaryKeys, options);
    }

    async findMany(primaryKeys: PrimaryKey[]): Promise<PageResult<TckWorkOrderObject>> {
        const page = await super.findMany(primaryKeys);
        return { ...page, data: page.data.map((obj) => this.#wrap(obj)) };
    }
}

export class TckWorkOrderQuery extends RuntimeQuery<TckWorkOrder, TckWorkOrderWhereFieldMap> {
    constructor(client: OntologyClient, objectTypeName: string, wrap: (obj: RuntimeObject<TckWorkOrder>) => TckWorkOrderObject) {
        super(client, objectTypeName, TckWorkOrderFields);
        (this as any).wrap = wrap;
    }

    where(where: TckWorkOrderWhereInput): this;
    where(condition: FilterCondition): this;
    where<K extends Extract<keyof TckWorkOrder, string>>(field: K, operator: QueryOperator, value?: TckWorkOrder[K] | ReadonlyArray<TckWorkOrder[K]> | unknown): this;
    where(field: string, operator: QueryOperator, value?: unknown): this;
    where(fieldOrWhere: string | FilterCondition | TckWorkOrderWhereInput, operator?: QueryOperator, value?: unknown): this {
        if (typeof fieldOrWhere === 'string') {
          return super.where(fieldOrWhere, operator!, value);
        }

        if (isFilterCondition(fieldOrWhere)) {
          return super.where(fieldOrWhere);
        }

        return super.where(fieldOrWhere);
    }

    clone(): TckWorkOrderQuery {
        return new TckWorkOrderQuery(this.client, this.objectTypeName, (this as any).wrap).copyStateFrom(this);
    }

    async execute(): Promise<PageResult<TckWorkOrderObject>> {
        const page = await super.execute();
        return { ...page, data: page.data.map((obj) => (this as any).wrap(obj)) };
    }

    async first(): Promise<TckWorkOrderObject | undefined> {
        const page = await this.clone().limit(1).execute();
        return page.data[0];
    }

    async toArray(): Promise<TckWorkOrderObject[]> {
        const page = await this.execute();
        return page.data;
    }

    async *iterate(pageSize: number = 200): AsyncIterable<TckWorkOrderObject> {
        for await (const obj of super.iterate(pageSize)) {
          yield (this as any).wrap(obj);
        }
    }
}
