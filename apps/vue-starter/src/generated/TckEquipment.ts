import type { WhereClause, ArrayFilterOps, BooleanFilterOps, DateFilterOps, DecimalFilterOps, EnumFilterOps, GeoPointFilterOps, GeoShapeFilterOps, MediaFilterOps, NumberFilterOps, StringFilterOps, StructFilterOps, TimeSeriesFilterOps } from "./where-types.js";
import type { SysPercent0100, SysPpm, SysDurationSec, SysLengthMm, SysMassKg, SysGeoLat, SysGeoLon, MfgTorqueNm, SysCurrencyCny, SysCurrencyUsd, SysTemperatureC, SysPhoneCn, SysEmail, SysCnIdCard, SysUrl } from "./value-types.js";

/**
 * 产线设备台账 (tck_equipment)
 * 跨语言 OSDK 契约标准对象（覆盖全部 16 种物理类型、Enum/Derived、全部 15 种内置系统 ValueType 与自定义物理量纲 ValueType）
 */
export interface TckEquipment extends Record<string, unknown> {
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equip_id: string;
    /**
     * 设备名称 (equip_name)
     * [type=STRING]
     */
    equip_name: string;
    /**
     * 运行状态 (status)
     * [type=STRING]
     */
    status?: "RUNNING" | "IDLE" | "FAULT";
    /**
     * 健康等级（派生只读） (health_grade)
     * 由后端实时派生的设备健康评级，不可直接写回
     * [type=STRING, readonly]
     */
    health_grade?: string;
    /**
     * 维护说明 (notes_rich)
     * [type=RICH_TEXT]
     */
    notes_rich?: string;
    /**
     * 产线编号 (line_no)
     * [type=INTEGER]
     */
    line_no?: number;
    /**
     * 累计周期数 (cycle_count)
     * [type=LONG]
     */
    cycle_count?: number;
    /**
     * 综合效率 (oee_pct)
     * [type=DOUBLE]
     */
    oee_pct?: SysPercent0100;
    /**
     * 不良率 (PPM) (defect_rate_ppm)
     * [type=DOUBLE]
     */
    defect_rate_ppm?: SysPpm;
    /**
     * 单件节拍时长 (秒) (cycle_time_sec)
     * [type=DOUBLE]
     */
    cycle_time_sec?: SysDurationSec;
    /**
     * 主轴行程尺寸 (mm) (spindle_length_mm)
     * [type=DOUBLE]
     */
    spindle_length_mm?: SysLengthMm;
    /**
     * 整机重量 (kg) (machine_mass_kg)
     * [type=DOUBLE]
     */
    machine_mass_kg?: SysMassKg;
    /**
     * 安装纬度 (WGS84) (install_lat)
     * [type=DOUBLE]
     */
    install_lat?: SysGeoLat;
    /**
     * 安装经度 (WGS84) (install_lon)
     * [type=DOUBLE]
     */
    install_lon?: SysGeoLon;
    /**
     * 主轴额定扭矩 (N·m) (spindle_torque_nm)
     * 工作空间自定义物理量纲 ValueType 示例
     * [type=DOUBLE]
     */
    spindle_torque_nm?: MfgTorqueNm;
    /**
     * 单台资产价值 (CNY) (unit_cost_cny)
     * [type=DECIMAL]
     */
    unit_cost_cny?: SysCurrencyCny;
    /**
     * 进口报关单价 (USD) (import_price_usd)
     * [type=DECIMAL]
     */
    import_price_usd?: SysCurrencyUsd;
    /**
     * 是否瓶颈设备 (is_critical)
     * [type=BOOLEAN]
     */
    is_critical?: boolean;
    /**
     * 投产日期 (commissioned_date)
     * [type=DATE]
     */
    commissioned_date?: string;
    /**
     * 最近心跳时间 (last_heartbeat_at)
     * [type=TIMESTAMP]
     */
    last_heartbeat_at?: string;
    /**
     * 标签列表 (tags)
     * [type=ARRAY]
     */
    tags?: unknown[];
    /**
     * 扩展规格 (spec_payload)
     * [type=STRUCT]
     */
    spec_payload?: Record<string, unknown>;
    /**
     * 车间坐标 (location_point)
     * [type=GEOPOINT]
     */
    location_point?: { type: "Point"; coordinates: [number, number] };
    /**
     * 安全围栏 (safety_zone)
     * [type=GEOSHAPE]
     */
    safety_zone?: { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown };
    /**
     * 操作手册 (manual_doc)
     * [type=MEDIA_REF]
     */
    manual_doc?: string;
    /**
     * 巡检照片集 (inspection_photos)
     * [type=MEDIA_LIST]
     */
    inspection_photos?: string[];
    /**
     * 主轴温度曲线 (spindle_temp_ts)
     * [type=TIME_SERIES]
     */
    spindle_temp_ts?: SysTemperatureC;
    /**
     * 负责人电话 (owner_phone)
     * [type=STRING, PII]
     */
    owner_phone?: SysPhoneCn;
    /**
     * 负责人邮箱 (owner_email)
     * [type=STRING, PII]
     */
    owner_email?: SysEmail;
    /**
     * 操作员身份证号 (operator_id_card)
     * [type=STRING, PII]
     */
    operator_id_card?: SysCnIdCard;
    /**
     * 数字孪生看板链接 (twin_portal_url)
     * [type=STRING]
     */
    twin_portal_url?: SysUrl;
}

/** 产线设备台账 可写存储属性（已自动排除只读/派生/时序属性） */
export interface TckEquipmentWritableProperties {
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equip_id: string;
    /**
     * 设备名称 (equip_name)
     * [type=STRING]
     */
    equip_name: string;
    /**
     * 运行状态 (status)
     * [type=STRING]
     */
    status?: "RUNNING" | "IDLE" | "FAULT";
    /**
     * 维护说明 (notes_rich)
     * [type=RICH_TEXT]
     */
    notes_rich?: string;
    /**
     * 产线编号 (line_no)
     * [type=INTEGER]
     */
    line_no?: number;
    /**
     * 累计周期数 (cycle_count)
     * [type=LONG]
     */
    cycle_count?: number;
    /**
     * 综合效率 (oee_pct)
     * [type=DOUBLE]
     */
    oee_pct?: SysPercent0100;
    /**
     * 不良率 (PPM) (defect_rate_ppm)
     * [type=DOUBLE]
     */
    defect_rate_ppm?: SysPpm;
    /**
     * 单件节拍时长 (秒) (cycle_time_sec)
     * [type=DOUBLE]
     */
    cycle_time_sec?: SysDurationSec;
    /**
     * 主轴行程尺寸 (mm) (spindle_length_mm)
     * [type=DOUBLE]
     */
    spindle_length_mm?: SysLengthMm;
    /**
     * 整机重量 (kg) (machine_mass_kg)
     * [type=DOUBLE]
     */
    machine_mass_kg?: SysMassKg;
    /**
     * 安装纬度 (WGS84) (install_lat)
     * [type=DOUBLE]
     */
    install_lat?: SysGeoLat;
    /**
     * 安装经度 (WGS84) (install_lon)
     * [type=DOUBLE]
     */
    install_lon?: SysGeoLon;
    /**
     * 主轴额定扭矩 (N·m) (spindle_torque_nm)
     * 工作空间自定义物理量纲 ValueType 示例
     * [type=DOUBLE]
     */
    spindle_torque_nm?: MfgTorqueNm;
    /**
     * 单台资产价值 (CNY) (unit_cost_cny)
     * [type=DECIMAL]
     */
    unit_cost_cny?: SysCurrencyCny;
    /**
     * 进口报关单价 (USD) (import_price_usd)
     * [type=DECIMAL]
     */
    import_price_usd?: SysCurrencyUsd;
    /**
     * 是否瓶颈设备 (is_critical)
     * [type=BOOLEAN]
     */
    is_critical?: boolean;
    /**
     * 投产日期 (commissioned_date)
     * [type=DATE]
     */
    commissioned_date?: string;
    /**
     * 最近心跳时间 (last_heartbeat_at)
     * [type=TIMESTAMP]
     */
    last_heartbeat_at?: string;
    /**
     * 标签列表 (tags)
     * [type=ARRAY]
     */
    tags?: unknown[];
    /**
     * 扩展规格 (spec_payload)
     * [type=STRUCT]
     */
    spec_payload?: Record<string, unknown>;
    /**
     * 车间坐标 (location_point)
     * [type=GEOPOINT]
     */
    location_point?: { type: "Point"; coordinates: [number, number] };
    /**
     * 安全围栏 (safety_zone)
     * [type=GEOSHAPE]
     */
    safety_zone?: { type: "Polygon" | "MultiPolygon" | "LineString" | "Point"; coordinates: unknown };
    /**
     * 操作手册 (manual_doc)
     * [type=MEDIA_REF]
     */
    manual_doc?: string;
    /**
     * 巡检照片集 (inspection_photos)
     * [type=MEDIA_LIST]
     */
    inspection_photos?: string[];
    /**
     * 负责人电话 (owner_phone)
     * [type=STRING, PII]
     */
    owner_phone?: SysPhoneCn;
    /**
     * 负责人邮箱 (owner_email)
     * [type=STRING, PII]
     */
    owner_email?: SysEmail;
    /**
     * 操作员身份证号 (operator_id_card)
     * [type=STRING, PII]
     */
    operator_id_card?: SysCnIdCard;
    /**
     * 数字孪生看板链接 (twin_portal_url)
     * [type=STRING]
     */
    twin_portal_url?: SysUrl;
}

/** 产线设备台账 创建入参（主键可选，仅包含可写存储属性） */
export type TckEquipmentCreateInput = Omit<TckEquipmentWritableProperties, "equip_id"> & { equip_id?: string | number };
/** 产线设备台账 更新入参（禁止修改主键及只读/派生/时序属性） */
export type TckEquipmentUpdateInput = Partial<Omit<TckEquipmentWritableProperties, "equip_id">>;
/** 产线设备台账 幂等写入入参（必须提供主键，仅包含可写存储属性） */
export type TckEquipmentUpsertInput = Partial<TckEquipmentWritableProperties> & { equip_id: string | number };

/** 产线设备台账 属性线名映射常量 */
export const TckEquipmentFields = {
  equip_id: "equip_id",
  equip_name: "equip_name",
  status: "status",
  health_grade: "health_grade",
  notes_rich: "notes_rich",
  line_no: "line_no",
  cycle_count: "cycle_count",
  oee_pct: "oee_pct",
  defect_rate_ppm: "defect_rate_ppm",
  cycle_time_sec: "cycle_time_sec",
  spindle_length_mm: "spindle_length_mm",
  machine_mass_kg: "machine_mass_kg",
  install_lat: "install_lat",
  install_lon: "install_lon",
  spindle_torque_nm: "spindle_torque_nm",
  unit_cost_cny: "unit_cost_cny",
  import_price_usd: "import_price_usd",
  is_critical: "is_critical",
  commissioned_date: "commissioned_date",
  last_heartbeat_at: "last_heartbeat_at",
  tags: "tags",
  spec_payload: "spec_payload",
  location_point: "location_point",
  safety_zone: "safety_zone",
  manual_doc: "manual_doc",
  inspection_photos: "inspection_photos",
  spindle_temp_ts: "spindle_temp_ts",
  owner_phone: "owner_phone",
  owner_email: "owner_email",
  operator_id_card: "operator_id_card",
  twin_portal_url: "twin_portal_url",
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
    equip_id?: StringFilterOps;
    equip_name?: StringFilterOps;
    status?: EnumFilterOps<"RUNNING" | "IDLE" | "FAULT">;
    health_grade?: StringFilterOps;
    notes_rich?: StringFilterOps;
    line_no?: NumberFilterOps;
    cycle_count?: NumberFilterOps;
    oee_pct?: NumberFilterOps;
    defect_rate_ppm?: NumberFilterOps;
    cycle_time_sec?: NumberFilterOps;
    spindle_length_mm?: NumberFilterOps;
    machine_mass_kg?: NumberFilterOps;
    install_lat?: NumberFilterOps;
    install_lon?: NumberFilterOps;
    spindle_torque_nm?: NumberFilterOps;
    unit_cost_cny?: DecimalFilterOps;
    import_price_usd?: DecimalFilterOps;
    is_critical?: BooleanFilterOps;
    commissioned_date?: DateFilterOps;
    last_heartbeat_at?: DateFilterOps;
    tags?: ArrayFilterOps;
    spec_payload?: StructFilterOps;
    location_point?: GeoPointFilterOps;
    safety_zone?: GeoShapeFilterOps;
    manual_doc?: MediaFilterOps;
    inspection_photos?: MediaFilterOps;
    spindle_temp_ts?: TimeSeriesFilterOps;
    owner_phone?: StringFilterOps;
    owner_email?: StringFilterOps;
    operator_id_card?: StringFilterOps;
    twin_portal_url?: StringFilterOps;
}

/** 产线设备台账 强类型 $where 过滤条件（支持 $and / $or / $not 组合） */
export type TckEquipmentWhereInput = WhereClause<TckEquipmentWhereFieldMap>;
