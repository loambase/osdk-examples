import type { SysCurrencyCny, SysDurationMin, SysEmail } from "./value-types.js";

/**
 * 维保工单 (tck_work_order)
 * 关联设备维保工单（覆盖 1:N 遍历、sys.duration_min 时长换算与自定义受控枚举 ValueType）
 */
export interface TckWorkOrder extends Record<string, unknown> {
    /**
     * 工单号 (wo_id)
     * [type=STRING]
     */
    wo_id: string;
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equip_id: string;
    /**
     * 严重等级 (severity)
     * 自定义受控枚举 ValueType (mfg.work_order_severity)
     * [type=STRING]
     */
    severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    /**
     * 预估费用 (CNY) (estimated_cost)
     * [type=DECIMAL]
     */
    estimated_cost?: SysCurrencyCny;
    /**
     * 计划维保时长 (分钟) (planned_duration_min)
     * [type=DOUBLE]
     */
    planned_duration_min?: SysDurationMin;
    /**
     * 工程师邮箱 (assignee_email)
     * [type=STRING, PII]
     */
    assignee_email?: SysEmail;
}

/** 维保工单 可写存储属性（已自动排除只读/派生/时序属性） */
export interface TckWorkOrderWritableProperties {
    /**
     * 工单号 (wo_id)
     * [type=STRING]
     */
    wo_id: string;
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equip_id: string;
    /**
     * 严重等级 (severity)
     * 自定义受控枚举 ValueType (mfg.work_order_severity)
     * [type=STRING]
     */
    severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    /**
     * 预估费用 (CNY) (estimated_cost)
     * [type=DECIMAL]
     */
    estimated_cost?: SysCurrencyCny;
    /**
     * 计划维保时长 (分钟) (planned_duration_min)
     * [type=DOUBLE]
     */
    planned_duration_min?: SysDurationMin;
    /**
     * 工程师邮箱 (assignee_email)
     * [type=STRING, PII]
     */
    assignee_email?: SysEmail;
}

/** 维保工单 创建入参（主键可选，仅包含可写存储属性） */
export type TckWorkOrderCreateInput = Omit<TckWorkOrderWritableProperties, "wo_id"> & { wo_id?: string | number };
/** 维保工单 更新入参（禁止修改主键及只读/派生/时序属性） */
export type TckWorkOrderUpdateInput = Partial<Omit<TckWorkOrderWritableProperties, "wo_id">>;
/** 维保工单 幂等写入入参（必须提供主键，仅包含可写存储属性） */
export type TckWorkOrderUpsertInput = Partial<TckWorkOrderWritableProperties> & { wo_id: string | number };

/** 维保工单 属性线名映射常量 */
export const TckWorkOrderFields = {
  wo_id: "wo_id",
  equip_id: "equip_id",
  severity: "severity",
  estimated_cost: "estimated_cost",
  planned_duration_min: "planned_duration_min",
  assignee_email: "assignee_email",
} as const;

/** 严重等级 枚举展示文案 */
export const TckWorkOrderSeverityLabels: Record<NonNullable<TckWorkOrder["severity"]>, string> = {
  "LOW": "低",
  "MEDIUM": "中",
  "HIGH": "高",
  "CRITICAL": "紧急",
};
