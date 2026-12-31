// Auto-generated typed Action input schemas
/** 派发设备维保单 (tck_equipment.dispatch_maintenance) */
export interface TckEquipmentDispatchMaintenanceInput {
    /** 优先级 */
    priority: string;
    /** 派单原因 */
    reason: string;
    /** 维保预算上限 (CNY) */
    budget_limit_cny?: string;
}

/** 批量变更设备状态 (tck_equipment.batch_mark_status) */
export interface TckEquipmentBatchMarkStatusInput {
    /** 目标状态 */
    target_status: string;
}

/** Semantic Action key (ObjectName.actionApiName) -> typed input payload map */
export interface OntologyActionInputMap {
    "tck_equipment.dispatch_maintenance": TckEquipmentDispatchMaintenanceInput;
    "tck_equipment.batch_mark_status": TckEquipmentBatchMarkStatusInput;
}
