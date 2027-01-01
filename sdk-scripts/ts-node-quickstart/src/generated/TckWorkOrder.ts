import { RuntimeObject, RuntimeLinkNavigator, type OntologyClient, type ActionExecuteOptions, type ActionResult, type MetricEvaluationOptions, type MetricResult, type PrimaryKey, type WhereClause, type DecimalFilterOps, type EnumFilterOps, type NumberFilterOps, type StringFilterOps } from "@loambase/osdk-runtime";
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

/** 维保工单 可写存储属性（已自动排除只读/派生/时序属性） */
export interface TckWorkOrderWritableProperties {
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
    severity?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    /**
     * 预估费用 (CNY) (estimated_cost)
     * [type=DECIMAL]
     */
    estimatedCost?: SysCurrencyCny;
    /**
     * 计划维保时长 (分钟) (planned_duration_min)
     * [type=DOUBLE]
     */
    plannedDurationMin?: SysDurationMin;
    /**
     * 工程师邮箱 (assignee_email)
     * [type=STRING, PII]
     */
    assigneeEmail?: SysEmail;
}

/** 维保工单 创建入参（主键可选，仅包含可写存储属性） */
export type TckWorkOrderCreateInput = Omit<TckWorkOrderWritableProperties, "woId"> & { woId?: PrimaryKey };
/** 维保工单 更新入参（禁止修改主键及只读/派生/时序属性） */
export type TckWorkOrderUpdateInput = Partial<Omit<TckWorkOrderWritableProperties, "woId">>;
/** 维保工单 幂等写入入参（必须提供主键，仅包含可写存储属性） */
export type TckWorkOrderUpsertInput = Partial<TckWorkOrderWritableProperties> & { woId: PrimaryKey };

/** 维保工单 属性线名映射常量 */
export const TckWorkOrderFields = {
  woId: "wo_id",
  equipId: "equip_id",
  severity: "severity",
  estimatedCost: "estimated_cost",
  plannedDurationMin: "planned_duration_min",
  assigneeEmail: "assignee_email",
} as const;

/** 维保工单 合法线名属性键联合类型 */
export type TckWorkOrderFieldName = (typeof TckWorkOrderFields)[keyof typeof TckWorkOrderFields];

/** 严重等级 枚举展示文案 */
export const TckWorkOrderSeverityLabels: Record<NonNullable<TckWorkOrder["severity"]>, string> = {
  "LOW": "低",
  "MEDIUM": "中",
  "HIGH": "高",
  "CRITICAL": "紧急",
};

/** 维保工单 强类型过滤字段映射（按物理类型锁定合法操作符） */
export interface TckWorkOrderWhereFieldMap {
    woId?: StringFilterOps;
    equipId?: StringFilterOps;
    severity?: EnumFilterOps<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">;
    estimatedCost?: DecimalFilterOps;
    plannedDurationMin?: NumberFilterOps;
    assigneeEmail?: StringFilterOps;
}

/** 维保工单 强类型 $where 过滤条件（支持 $and / $or / $not 组合） */
export type TckWorkOrderWhereInput = WhereClause<TckWorkOrderWhereFieldMap>;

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
