import { RuntimeObject, RuntimeLinkNavigator, type OntologyClient, type ActionExecuteOptions, type ActionResult, type MetricEvaluationOptions, type MetricResult, type PrimaryKey } from "@loambase/osdk-runtime";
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
    woId: string;
    /**
     * 设备编码 (equip_id)
     * [type=STRING]
     */
    equipId: string;
    /**
     * 严重等级 (severity)
     * 自定义受控枚举 ValueType (mfg.work_order_severity)
     * [type=STRING]
     */
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    /**
     * 预估费用 (CNY) (estimated_cost)
     * [type=DECIMAL]
     */
    estimatedCost: SysCurrencyCny;
    /**
     * 计划维保时长 (分钟) (planned_duration_min)
     * [type=DOUBLE]
     */
    plannedDurationMin: SysDurationMin;
    /**
     * 工程师邮箱 (assignee_email)
     * [type=STRING, PII]
     */
    assigneeEmail: SysEmail;
}

/** 维保工单 属性线名映射常量 */
export const TckWorkOrderFields = {
  woId: "wo_id",
  equipId: "equip_id",
  severity: "severity",
  estimatedCost: "estimated_cost",
  plannedDurationMin: "planned_duration_min",
  assigneeEmail: "assignee_email",
} as const;

/** 严重等级 枚举展示文案 */
export const TckWorkOrderSeverityLabels: Record<NonNullable<TckWorkOrder["severity"]>, string> = {
  "LOW": "低",
  "MEDIUM": "中",
  "HIGH": "高",
  "CRITICAL": "紧急",
};

/**
 * 维保工单 实例对象 (tck_work_order)
 * 关联设备维保工单（覆盖 1:N 遍历、sys.duration_min 时长换算与自定义受控枚举 ValueType）
 */
export class TckWorkOrderObject extends RuntimeObject<TckWorkOrder> {
    constructor(client: OntologyClient, objectTypeName: string, primaryKey: PrimaryKey, properties?: Partial<TckWorkOrder>) {
        super(client, objectTypeName, primaryKey, properties);
    }

    /** 工单号 */
    get woId(): string {
        return this.get("wo_id") as string;
    }

    /** 设备编码 */
    get equipId(): string {
        return this.get("equip_id") as string;
    }

    /**
     * 严重等级
     * 自定义受控枚举 ValueType (mfg.work_order_severity)
     */
    get severity(): "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" {
        return this.get("severity") as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    }

    /** 预估费用 (CNY) */
    get estimatedCost(): SysCurrencyCny {
        return this.get("estimated_cost") as SysCurrencyCny;
    }

    /** 计划维保时长 (分钟) */
    get plannedDurationMin(): SysDurationMin {
        return this.get("planned_duration_min") as SysDurationMin;
    }

    /**
     * 工程师邮箱
     * @pii
     */
    get assigneeEmail(): SysEmail {
        return this.get("assignee_email") as SysEmail;
    }
}
