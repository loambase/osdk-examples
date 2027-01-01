import { RuntimeObject, RuntimeLinkNavigator, type OntologyClient, type ActionExecuteOptions, type ActionResult, type MetricEvaluationOptions, type MetricResult, type PrimaryKey, type WhereClause, type ArrayFilterOps, type BooleanFilterOps, type DateFilterOps, type DecimalFilterOps, type EnumFilterOps, type GeoPointFilterOps, type GeoShapeFilterOps, type MediaFilterOps, type NumberFilterOps, type StringFilterOps, type StructFilterOps, type TimeSeriesFilterOps, type RuntimeCallOptions } from "@loambase/osdk-runtime";
import type { SysPercent0100, SysPpm, SysDurationSec, SysLengthMm, SysMassKg, SysGeoLat, SysGeoLon, MfgTorqueNm, SysCurrencyCny, SysCurrencyUsd, SysTemperatureC, SysPhoneCn, SysEmail, SysCnIdCard, SysUrl } from "./value-types.js";
import type { TckEquipmentDispatchMaintenanceInput } from "./action-inputs.js";
import type { CalcEquipmentRiskScoreParams, CalcEquipmentRiskScoreOutput } from "./function-types.js";
import { type TckWorkOrder, TckWorkOrderObject } from "./TckWorkOrder.js";

/**
 * 产线设备台账 (tck_equipment)
 * 跨语言 OSDK 契约标准对象（覆盖全部 16 种物理类型、Enum/Derived、全部 15 种内置系统 ValueType 与自定义物理量纲 ValueType）
 */
export interface TckEquipment extends Record<string, unknown> {
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equipId: string;
    /**
     * 设备名称 (equip_name)
     * [type=STRING]
     */
    equipName: string;
    /**
     * 运行状态 (status)
     * [type=STRING]
     */
    status: "RUNNING" | "IDLE" | "FAULT";
    /**
     * 健康等级（派生只读） (health_grade)
     * 由后端实时派生的设备健康评级，不可直接写回
     * [type=STRING, readonly]
     */
    healthGrade: string;
    /**
     * 维护说明 (notes_rich)
     * [type=RICH_TEXT]
     */
    notesRich: string;
    /**
     * 产线编号 (line_no)
     * [type=INTEGER]
     */
    lineNo: number;
    /**
     * 累计周期数 (cycle_count)
     * [type=LONG]
     */
    cycleCount: number;
    /**
     * 综合效率 (oee_pct)
     * [type=DOUBLE]
     */
    oeePct: SysPercent0100;
    /**
     * 不良率 (PPM) (defect_rate_ppm)
     * [type=DOUBLE]
     */
    defectRatePpm: SysPpm;
    /**
     * 单件节拍时长 (秒) (cycle_time_sec)
     * [type=DOUBLE]
     */
    cycleTimeSec: SysDurationSec;
    /**
     * 主轴行程尺寸 (mm) (spindle_length_mm)
     * [type=DOUBLE]
     */
    spindleLengthMm: SysLengthMm;
    /**
     * 整机重量 (kg) (machine_mass_kg)
     * [type=DOUBLE]
     */
    machineMassKg: SysMassKg;
    /**
     * 安装纬度 (WGS84) (install_lat)
     * [type=DOUBLE]
     */
    installLat: SysGeoLat;
    /**
     * 安装经度 (WGS84) (install_lon)
     * [type=DOUBLE]
     */
    installLon: SysGeoLon;
    /**
     * 主轴额定扭矩 (N·m) (spindle_torque_nm)
     * 工作空间自定义物理量纲 ValueType 示例
     * [type=DOUBLE]
     */
    spindleTorqueNm: MfgTorqueNm;
    /**
     * 单台资产价值 (CNY) (unit_cost_cny)
     * [type=DECIMAL]
     */
    unitCostCny: SysCurrencyCny;
    /**
     * 进口报关单价 (USD) (import_price_usd)
     * [type=DECIMAL]
     */
    importPriceUsd: SysCurrencyUsd;
    /**
     * 是否瓶颈设备 (is_critical)
     * [type=BOOLEAN]
     */
    isCritical: boolean;
    /**
     * 投产日期 (commissioned_date)
     * [type=DATE]
     */
    commissionedDate: string;
    /**
     * 最近心跳时间 (last_heartbeat_at)
     * [type=TIMESTAMP]
     */
    lastHeartbeatAt: string;
    /**
     * 标签列表 (tags)
     * [type=ARRAY]
     */
    tags: unknown[];
    /**
     * 扩展规格 (spec_payload)
     * [type=STRUCT]
     */
    specPayload: Record<string, unknown>;
    /**
     * 车间坐标 (location_point)
     * [type=GEOPOINT]
     */
    locationPoint: { type: "Point"; coordinates: [number, number] };
    /**
     * 安全围栏 (safety_zone)
     * [type=GEOSHAPE]
     */
    safetyZone: { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown };
    /**
     * 操作手册 (manual_doc)
     * [type=MEDIA_REF]
     */
    manualDoc: string;
    /**
     * 巡检照片集 (inspection_photos)
     * [type=MEDIA_LIST]
     */
    inspectionPhotos: string[];
    /**
     * 主轴温度曲线 (spindle_temp_ts)
     * [type=TIME_SERIES]
     */
    spindleTempTs: SysTemperatureC;
    /**
     * 负责人电话 (owner_phone)
     * [type=STRING, PII]
     */
    ownerPhone: SysPhoneCn;
    /**
     * 负责人邮箱 (owner_email)
     * [type=STRING, PII]
     */
    ownerEmail: SysEmail;
    /**
     * 操作员身份证号 (operator_id_card)
     * [type=STRING, PII]
     */
    operatorIdCard: SysCnIdCard;
    /**
     * 数字孪生看板链接 (twin_portal_url)
     * [type=STRING]
     */
    twinPortalUrl: SysUrl;
}

/** 产线设备台账 可写存储属性（已自动排除只读/派生/时序属性） */
export interface TckEquipmentWritableProperties {
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equipId: string;
    /**
     * 设备名称 (equip_name)
     * [type=STRING]
     */
    equipName: string;
    /**
     * 运行状态 (status)
     * [type=STRING]
     */
    status?: "RUNNING" | "IDLE" | "FAULT";
    /**
     * 维护说明 (notes_rich)
     * [type=RICH_TEXT]
     */
    notesRich?: string;
    /**
     * 产线编号 (line_no)
     * [type=INTEGER]
     */
    lineNo?: number;
    /**
     * 累计周期数 (cycle_count)
     * [type=LONG]
     */
    cycleCount?: number;
    /**
     * 综合效率 (oee_pct)
     * [type=DOUBLE]
     */
    oeePct?: SysPercent0100;
    /**
     * 不良率 (PPM) (defect_rate_ppm)
     * [type=DOUBLE]
     */
    defectRatePpm?: SysPpm;
    /**
     * 单件节拍时长 (秒) (cycle_time_sec)
     * [type=DOUBLE]
     */
    cycleTimeSec?: SysDurationSec;
    /**
     * 主轴行程尺寸 (mm) (spindle_length_mm)
     * [type=DOUBLE]
     */
    spindleLengthMm?: SysLengthMm;
    /**
     * 整机重量 (kg) (machine_mass_kg)
     * [type=DOUBLE]
     */
    machineMassKg?: SysMassKg;
    /**
     * 安装纬度 (WGS84) (install_lat)
     * [type=DOUBLE]
     */
    installLat?: SysGeoLat;
    /**
     * 安装经度 (WGS84) (install_lon)
     * [type=DOUBLE]
     */
    installLon?: SysGeoLon;
    /**
     * 主轴额定扭矩 (N·m) (spindle_torque_nm)
     * 工作空间自定义物理量纲 ValueType 示例
     * [type=DOUBLE]
     */
    spindleTorqueNm?: MfgTorqueNm;
    /**
     * 单台资产价值 (CNY) (unit_cost_cny)
     * [type=DECIMAL]
     */
    unitCostCny?: SysCurrencyCny;
    /**
     * 进口报关单价 (USD) (import_price_usd)
     * [type=DECIMAL]
     */
    importPriceUsd?: SysCurrencyUsd;
    /**
     * 是否瓶颈设备 (is_critical)
     * [type=BOOLEAN]
     */
    isCritical?: boolean;
    /**
     * 投产日期 (commissioned_date)
     * [type=DATE]
     */
    commissionedDate?: string;
    /**
     * 最近心跳时间 (last_heartbeat_at)
     * [type=TIMESTAMP]
     */
    lastHeartbeatAt?: string;
    /**
     * 标签列表 (tags)
     * [type=ARRAY]
     */
    tags?: unknown[];
    /**
     * 扩展规格 (spec_payload)
     * [type=STRUCT]
     */
    specPayload?: Record<string, unknown>;
    /**
     * 车间坐标 (location_point)
     * [type=GEOPOINT]
     */
    locationPoint?: { type: "Point"; coordinates: [number, number] };
    /**
     * 安全围栏 (safety_zone)
     * [type=GEOSHAPE]
     */
    safetyZone?: { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown };
    /**
     * 操作手册 (manual_doc)
     * [type=MEDIA_REF]
     */
    manualDoc?: string;
    /**
     * 巡检照片集 (inspection_photos)
     * [type=MEDIA_LIST]
     */
    inspectionPhotos?: string[];
    /**
     * 负责人电话 (owner_phone)
     * [type=STRING, PII]
     */
    ownerPhone?: SysPhoneCn;
    /**
     * 负责人邮箱 (owner_email)
     * [type=STRING, PII]
     */
    ownerEmail?: SysEmail;
    /**
     * 操作员身份证号 (operator_id_card)
     * [type=STRING, PII]
     */
    operatorIdCard?: SysCnIdCard;
    /**
     * 数字孪生看板链接 (twin_portal_url)
     * [type=STRING]
     */
    twinPortalUrl?: SysUrl;
}

/** 产线设备台账 创建入参（主键可选，仅包含可写存储属性） */
export type TckEquipmentCreateInput = Omit<TckEquipmentWritableProperties, "equipId"> & { equipId?: PrimaryKey };
/** 产线设备台账 更新入参（禁止修改主键及只读/派生/时序属性） */
export type TckEquipmentUpdateInput = Partial<Omit<TckEquipmentWritableProperties, "equipId">>;
/** 产线设备台账 幂等写入入参（必须提供主键，仅包含可写存储属性） */
export type TckEquipmentUpsertInput = Partial<TckEquipmentWritableProperties> & { equipId: PrimaryKey };

/** 产线设备台账 属性线名映射常量 */
export const TckEquipmentFields = {
  equipId: "equip_id",
  equipName: "equip_name",
  status: "status",
  healthGrade: "health_grade",
  notesRich: "notes_rich",
  lineNo: "line_no",
  cycleCount: "cycle_count",
  oeePct: "oee_pct",
  defectRatePpm: "defect_rate_ppm",
  cycleTimeSec: "cycle_time_sec",
  spindleLengthMm: "spindle_length_mm",
  machineMassKg: "machine_mass_kg",
  installLat: "install_lat",
  installLon: "install_lon",
  spindleTorqueNm: "spindle_torque_nm",
  unitCostCny: "unit_cost_cny",
  importPriceUsd: "import_price_usd",
  isCritical: "is_critical",
  commissionedDate: "commissioned_date",
  lastHeartbeatAt: "last_heartbeat_at",
  tags: "tags",
  specPayload: "spec_payload",
  locationPoint: "location_point",
  safetyZone: "safety_zone",
  manualDoc: "manual_doc",
  inspectionPhotos: "inspection_photos",
  spindleTempTs: "spindle_temp_ts",
  ownerPhone: "owner_phone",
  ownerEmail: "owner_email",
  operatorIdCard: "operator_id_card",
  twinPortalUrl: "twin_portal_url",
} as const;

/** 产线设备台账 合法线名属性键联合类型 */
export type TckEquipmentFieldName = (typeof TckEquipmentFields)[keyof typeof TckEquipmentFields];

/** 运行状态 枚举展示文案 */
export const TckEquipmentStatusLabels: Record<NonNullable<TckEquipment["status"]>, string> = {
  "RUNNING": "运行中",
  "IDLE": "待机",
  "FAULT": "故障停机",
};

/** 产线设备台账 强类型过滤字段映射（按物理类型锁定合法操作符） */
export interface TckEquipmentWhereFieldMap {
    equipId?: StringFilterOps;
    equipName?: StringFilterOps;
    status?: EnumFilterOps<"RUNNING" | "IDLE" | "FAULT">;
    healthGrade?: StringFilterOps;
    notesRich?: StringFilterOps;
    lineNo?: NumberFilterOps;
    cycleCount?: NumberFilterOps;
    oeePct?: NumberFilterOps;
    defectRatePpm?: NumberFilterOps;
    cycleTimeSec?: NumberFilterOps;
    spindleLengthMm?: NumberFilterOps;
    machineMassKg?: NumberFilterOps;
    installLat?: NumberFilterOps;
    installLon?: NumberFilterOps;
    spindleTorqueNm?: NumberFilterOps;
    unitCostCny?: DecimalFilterOps;
    importPriceUsd?: DecimalFilterOps;
    isCritical?: BooleanFilterOps;
    commissionedDate?: DateFilterOps;
    lastHeartbeatAt?: DateFilterOps;
    tags?: ArrayFilterOps;
    specPayload?: StructFilterOps;
    locationPoint?: GeoPointFilterOps;
    safetyZone?: GeoShapeFilterOps;
    manualDoc?: MediaFilterOps;
    inspectionPhotos?: MediaFilterOps;
    spindleTempTs?: TimeSeriesFilterOps;
    ownerPhone?: StringFilterOps;
    ownerEmail?: StringFilterOps;
    operatorIdCard?: StringFilterOps;
    twinPortalUrl?: StringFilterOps;
}

/** 产线设备台账 强类型 $where 过滤条件（支持 $and / $or / $not 组合） */
export type TckEquipmentWhereInput = WhereClause<TckEquipmentWhereFieldMap>;

/**
 * 产线设备台账 实例对象 (tck_equipment)
 * 跨语言 OSDK 契约标准对象（覆盖全部 16 种物理类型、Enum/Derived、全部 15 种内置系统 ValueType 与自定义物理量纲 ValueType）
 */
export class TckEquipmentObject extends RuntimeObject<TckEquipment> {
    constructor(client: OntologyClient, objectTypeName: string, primaryKey: PrimaryKey, properties?: Partial<TckEquipment>) {
        super(client, objectTypeName, primaryKey, properties);
    }

    /** 设备编码 */
    get equipId(): string {
        return this.get("equip_id") as string;
    }

    /** 设备名称 */
    get equipName(): string {
        return this.get("equip_name") as string;
    }

    /** 运行状态 */
    get status(): "RUNNING" | "IDLE" | "FAULT" {
        return this.get("status") as "RUNNING" | "IDLE" | "FAULT";
    }

    /**
     * 健康等级（派生只读）
     * 由后端实时派生的设备健康评级，不可直接写回
     */
    get healthGrade(): string {
        return this.get("health_grade") as string;
    }

    /** 维护说明 */
    get notesRich(): string {
        return this.get("notes_rich") as string;
    }

    /** 产线编号 */
    get lineNo(): number {
        return this.get("line_no") as number;
    }

    /** 累计周期数 */
    get cycleCount(): number {
        return this.get("cycle_count") as number;
    }

    /** 综合效率 */
    get oeePct(): SysPercent0100 {
        return this.get("oee_pct") as SysPercent0100;
    }

    /** 不良率 (PPM) */
    get defectRatePpm(): SysPpm {
        return this.get("defect_rate_ppm") as SysPpm;
    }

    /** 单件节拍时长 (秒) */
    get cycleTimeSec(): SysDurationSec {
        return this.get("cycle_time_sec") as SysDurationSec;
    }

    /** 主轴行程尺寸 (mm) */
    get spindleLengthMm(): SysLengthMm {
        return this.get("spindle_length_mm") as SysLengthMm;
    }

    /** 整机重量 (kg) */
    get machineMassKg(): SysMassKg {
        return this.get("machine_mass_kg") as SysMassKg;
    }

    /** 安装纬度 (WGS84) */
    get installLat(): SysGeoLat {
        return this.get("install_lat") as SysGeoLat;
    }

    /** 安装经度 (WGS84) */
    get installLon(): SysGeoLon {
        return this.get("install_lon") as SysGeoLon;
    }

    /**
     * 主轴额定扭矩 (N·m)
     * 工作空间自定义物理量纲 ValueType 示例
     */
    get spindleTorqueNm(): MfgTorqueNm {
        return this.get("spindle_torque_nm") as MfgTorqueNm;
    }

    /** 单台资产价值 (CNY) */
    get unitCostCny(): SysCurrencyCny {
        return this.get("unit_cost_cny") as SysCurrencyCny;
    }

    /** 进口报关单价 (USD) */
    get importPriceUsd(): SysCurrencyUsd {
        return this.get("import_price_usd") as SysCurrencyUsd;
    }

    /** 是否瓶颈设备 */
    get isCritical(): boolean {
        return this.get("is_critical") as boolean;
    }

    /** 投产日期 */
    get commissionedDate(): string {
        return this.get("commissioned_date") as string;
    }

    /** 最近心跳时间 */
    get lastHeartbeatAt(): string {
        return this.get("last_heartbeat_at") as string;
    }

    /** 标签列表 */
    get tags(): unknown[] {
        return this.get("tags") as unknown[];
    }

    /** 扩展规格 */
    get specPayload(): Record<string, unknown> {
        return this.get("spec_payload") as Record<string, unknown>;
    }

    /** 车间坐标 */
    get locationPoint(): { type: "Point"; coordinates: [number, number] } {
        return this.get("location_point") as { type: "Point"; coordinates: [number, number] };
    }

    /** 安全围栏 */
    get safetyZone(): { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown } {
        return this.get("safety_zone") as { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown };
    }

    /** 操作手册 */
    get manualDoc(): string {
        return this.get("manual_doc") as string;
    }

    /** 巡检照片集 */
    get inspectionPhotos(): string[] {
        return this.get("inspection_photos") as string[];
    }

    /** 主轴温度曲线 */
    get spindleTempTs(): SysTemperatureC {
        return this.get("spindle_temp_ts") as SysTemperatureC;
    }

    /**
     * 负责人电话
     * @pii
     */
    get ownerPhone(): SysPhoneCn {
        return this.get("owner_phone") as SysPhoneCn;
    }

    /**
     * 负责人邮箱
     * @pii
     */
    get ownerEmail(): SysEmail {
        return this.get("owner_email") as SysEmail;
    }

    /**
     * 操作员身份证号
     * @pii
     */
    get operatorIdCard(): SysCnIdCard {
        return this.get("operator_id_card") as SysCnIdCard;
    }

    /** 数字孪生看板链接 */
    get twinPortalUrl(): SysUrl {
        return this.get("twin_portal_url") as SysUrl;
    }

    /** 派发设备维保单 (dispatch_maintenance) */
    async dispatchMaintenance(parameters?: TckEquipmentDispatchMaintenanceInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.execute("dispatch_maintenance", parameters ?? {}, { ...options, onObject: { objectTypeName: this.objectTypeName, primaryKey: this.primaryKey } });
    }

    /**
     * 校验：派发设备维保单 (dispatch_maintenance)
     * binding=SINGLE_INSTANCE
     */
    async validateDispatchMaintenance(parameters?: TckEquipmentDispatchMaintenanceInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.validate("dispatch_maintenance", parameters ?? {}, { ...options, onObject: { objectTypeName: this.objectTypeName, primaryKey: this.primaryKey } });
    }

    /**
     * 预演：派发设备维保单 (dispatch_maintenance)
     * binding=SINGLE_INSTANCE
     */
    async dryRunDispatchMaintenance(parameters?: TckEquipmentDispatchMaintenanceInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.dryRun("dispatch_maintenance", parameters ?? {}, { ...options, onObject: { objectTypeName: this.objectTypeName, primaryKey: this.primaryKey } });
    }

    /**
     * 暂存：派发设备维保单 (dispatch_maintenance)
     * binding=SINGLE_INSTANCE
     */
    async stageDispatchMaintenance(parameters?: TckEquipmentDispatchMaintenanceInput, options?: Omit<ActionExecuteOptions, 'onObject' | 'onObjects' | 'objectTypeName'>): Promise<ActionResult> {
        return this.client.action.stage("dispatch_maintenance", parameters ?? {}, { ...options, onObject: { objectTypeName: this.objectTypeName, primaryKey: this.primaryKey } });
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
     * 计算设备综合风险分 (calc_equipment_risk_score)
     * scope=OBJECT
     */
    async calcEquipmentRiskScore(params?: CalcEquipmentRiskScoreParams, options?: RuntimeCallOptions): Promise<CalcEquipmentRiskScoreOutput> {
        const res = await this.client.functions.executeOnObject<CalcEquipmentRiskScoreOutput, CalcEquipmentRiskScoreParams>(
          this.objectTypeName,
          this.primaryKey,
          "calc_equipment_risk_score",
          params ?? ({} as CalcEquipmentRiskScoreParams),
          options,
        );
        return res.result;
    }

    /**
     * 关联维保工单 (equipment_work_orders)
     * cardinality=ONE_TO_MANY -> tck_work_order
     */
    equipmentWorkOrders(): RuntimeLinkNavigator<TckWorkOrder, TckWorkOrderObject> {
        return new RuntimeLinkNavigator<TckWorkOrder, TckWorkOrderObject>(
          this.client,
          this as RuntimeObject<TckEquipment>,
          "equipment_work_orders",
          (obj) => new TckWorkOrderObject(this.client, obj.objectTypeName, obj.primaryKey, obj.properties),
        );
    }
}
