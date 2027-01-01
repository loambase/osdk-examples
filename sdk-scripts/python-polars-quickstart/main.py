from __future__ import annotations

import asyncio
import json
import os
from decimal import Decimal

import polars as pl
from loambase_osdk import (
    AggregateSpec,
    BatchWriteItem,
    GeoPoint,
    GeoShape,
    LoambaseApiError,
    ServicePrincipalTokenProvider,
)

from generated_sdk import (
    AsyncOntologyClient,
    CalcEquipmentRiskScoreInput,
    CalcEquipmentRiskScoreOutput,
    CalcEquipmentRiskScoreParams,
    OntologyClient,
    TckEquipment,
    TckEquipmentBatchMarkStatusInput,
    TckEquipmentCreate,
    TckEquipmentDispatchMaintenanceInput,
    TckEquipmentFields,
    TckEquipmentUpdate,
    TckWorkOrder,
    TckWorkOrderFields,
    VALUE_TYPE_META,
)


def main() -> None:
    base_url = os.environ.get("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
    member_token = os.environ.get("LOAMBASE_MEMBER_TOKEN", "member-token")
    tenant_b_token = os.environ.get("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token")
    workspace_id = os.environ.get("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
    tenant_id = os.environ.get("LOAMBASE_TENANT_ID", "tenant-1")

    # #region py-init-query
    # 0. Service Principal OAuth2 TokenProvider + OntologyClient.from_env() + verify_schema()
    sp_provider = ServicePrincipalTokenProvider(
        token_url=f"{base_url.rstrip('/')}/oauth/token",
        client_id=os.environ.get("LOAMBASE_CLIENT_ID", "python-analytics-job"),
        client_secret=os.environ.get("LOAMBASE_CLIENT_SECRET", "demo-secret"),
        tenant_id=tenant_id,
    )
    client = OntologyClient.from_env(
        env={
            "LOAMBASE_BASE_URL": base_url,
            "LOAMBASE_WORKSPACE_ID": workspace_id,
            "LOAMBASE_TENANT_ID": tenant_id,
        },
        token_provider=sp_provider,
        analytics_url=base_url,
    )

    sv = client.verify_schema()
    assert sv.matched is True, f"Schema drift detected: {sv.message}"

    # Assert ALL 17 generated semantic ValueTypes (15 system + 2 custom)
    assert len(VALUE_TYPE_META) == 17, f"Expected 17 ValueTypes, got {len(VALUE_TYPE_META)}"
    assert VALUE_TYPE_META["mfg.torque_nm"].unit == "N·m"
    assert VALUE_TYPE_META["mfg.torque_nm"].dimension == "TORQUE"
    assert VALUE_TYPE_META["mfg.work_order_severity"].polarity == "LOWER_IS_BETTER"
    assert VALUE_TYPE_META["sys.currency_cny"].unit == "¥"
    assert VALUE_TYPE_META["sys.currency_usd"].unit == "$"
    assert VALUE_TYPE_META["sys.duration_min"].unit == "min"

    # 1. Typed Property Predicates with Python operators (&, ==, >=) + SortSpec (.desc())
    page = (
        client.tck_equipment
        .filter((TckEquipmentFields.status == "RUNNING") & (TckEquipmentFields.oee_pct >= 80))
        .order_by(TckEquipmentFields.oee_pct.desc())
        .fetch_page(page=1, page_size=10)
    )
    assert page.total == 1 and len(page.records) == 1, f"Expected 1 RUNNING equipment, got {page.total}"
    eq = page.records[0]
    assert page.format_field(eq.equip_name, TckEquipment.Cols.equip_name) == "五轴龙门加工中心 A1"

    total_equipment_count = client.tck_equipment.count()
    assert total_equipment_count == 2, f"Expected 2 total equipment records, got {total_equipment_count}"

    agg_page = client.tck_equipment.aggregate(
        [AggregateSpec.sum(TckEquipment.Cols.unit_cost_cny, "total_asset_value")],
        group_by=[TckEquipment.Cols.status],
    )
    assert len(agg_page.records) == 2

    linked_orders = client.tck_equipment.traverse_equipment_work_orders("EQ-001")
    assert len(linked_orders.records) >= 1 and linked_orders.records[0].wo_id == "WO-1001"
    assert linked_orders.records[0].severity == "HIGH"

    # Assert ALL 16 physical PropertyTypes (+ Enum & Derived) on EQ-001
    assert eq.equip_id == "EQ-001"
    assert eq.equip_name == "五轴龙门加工中心 A1"
    assert eq.status == "RUNNING"
    assert eq.health_grade == "A"
    assert "主轴高精度校准完成" in (eq.notes_rich or "")
    assert eq.line_no == 1
    assert eq.cycle_count == 900719925474001
    assert eq.oee_pct == 88.5
    assert eq.defect_rate_ppm == 120.5
    assert eq.cycle_time_sec == 42.5
    assert eq.spindle_length_mm == 1250.0
    assert eq.machine_mass_kg == 8450.5
    assert eq.install_lat == 30.5928
    assert eq.install_lon == 114.3055
    assert eq.spindle_torque_nm == 385.2
    assert Decimal(str(eq.unit_cost_cny)) == Decimal("1250000.75")
    assert Decimal(str(eq.import_price_usd)) == Decimal("173611.21")
    assert eq.is_critical is True
    assert eq.commissioned_date == "2024-03-15"
    assert eq.last_heartbeat_at == "2026-12-30T08:30:00Z"
    assert eq.tags == ["bottleneck", "cnc-5axis"]
    assert isinstance(eq.spec_payload, dict) and eq.spec_payload.get("vendor") == "Shenyang-CNC"
    assert isinstance(eq.location_point, GeoPoint) and eq.location_point.type == "Point"
    assert isinstance(eq.safety_zone, GeoShape) and eq.safety_zone.type == "Polygon"
    assert eq.manual_doc == "media_doc_001"
    assert eq.inspection_photos == ["media_img_001", "media_img_002"]
    assert eq.owner_phone == "13800138001"
    assert eq.owner_email == "lead.a1@example.com"
    assert eq.operator_id_card == "420106199001011234"
    assert eq.twin_portal_url == "https://twin.example.com/equip/EQ-001"

    # Verify generated Action input model & TckWorkOrder Pydantic model
    action_input = TckEquipmentDispatchMaintenanceInput(
        priority="HIGH",
        reason="Python typed action payload",
        budget_limit_cny=Decimal("5000.00"),
    )
    assert action_input.budget_limit_cny == Decimal("5000.00")
    sample_wo = TckWorkOrder(
        wo_id="WO-1001",
        equip_id="EQ-001",
        severity="HIGH",
        estimated_cost=Decimal("4800.50"),
        planned_duration_min=90.0,
        assignee_email="maint.eng@example.com",
    )
    assert sample_wo.severity == "HIGH"

    # Extended Typed Field operators: ilike, geo_bbox, ts_agg_compare
    ilike_rows = client.tck_equipment.filter(TckEquipmentFields.equip_name.ilike("%龙门%")).fetch()
    assert len(ilike_rows) == 1 and ilike_rows[0].equip_id == "EQ-001"

    geo_filter_rows = client.tck_equipment.filter(
        TckEquipmentFields.location_point.geo_bbox(114.30, 30.59, 114.31, 30.595)
    ).fetch()
    assert len(geo_filter_rows) == 1 and geo_filter_rows[0].equip_id == "EQ-001"

    ts_filter_rows = client.tck_equipment.filter(
        TckEquipmentFields.spindle_temp_ts.ts_agg_compare("MAX", "GTE", 50.0)
    ).fetch()
    assert len(ts_filter_rows) == 1 and ts_filter_rows[0].equip_id == "EQ-001"
    # #endregion py-init-query

    # #region py-polars-slice
    # 2. Export governed analytics slice -> Polars DataFrame & group-by aggregation
    df = client.tck_equipment.to_polars(max_rows=50_000, prefer_parquet=False)
    assert isinstance(df, pl.DataFrame) and df.height == 2, f"Unexpected slice height: {df.height}"
    grouped = df.group_by(TckEquipment.Cols.status).agg(
        pl.col(TckEquipment.Cols.oee_pct).mean().alias("avg_oee")
    )
    assert grouped.height == 2
    # #endregion py-polars-slice

    # #region py-timeseries-geo
    # 3. Strongly-typed Time-Series & Geo accessors on generated TckEquipmentSet
    ts = client.tck_equipment.spindle_temp_ts.points(primary_keys=["EQ-001"])
    assert len(ts.series) == 1 and len(ts.series[0].points) == 3
    assert ts.series[0].points[0].float_value == 48.2

    geo = client.tck_equipment.location_point.in_bbox(114.0, 30.0, 115.0, 31.0)
    assert geo.total >= 1 and len(geo.records) >= 1
    assert isinstance(geo.records[0], TckEquipment) and geo.records[0].equip_id == "EQ-001"
    # #endregion py-timeseries-geo

    # #region py-function-primitives
    # 4. Functions on Objects (instance + ObjectSet) + Async Function + Built-in Analytics Primitive + ValueTypes
    risk_out = eq.calc_equipment_risk_score(CalcEquipmentRiskScoreParams(windowHours=24))
    assert isinstance(risk_out, CalcEquipmentRiskScoreOutput)
    assert risk_out.level == "HIGH" and (risk_out.riskScore or 0.0) >= 0.8

    repo_risk = client.tck_equipment.calc_equipment_risk_score("EQ-001", windowHours=24)
    assert isinstance(repo_risk, CalcEquipmentRiskScoreOutput)
    assert repo_risk.level == "HIGH" and (repo_risk.riskScore or 0.0) >= 0.8

    async_job = client.functions.calc_equipment_risk_score(
        CalcEquipmentRiskScoreInput(equipId="EQ-002", windowHours=24),
        async_mode=True,
    )
    async_run = client.get_function_run(str(async_job.effective_run_id))
    assert async_run.status == "SUCCEEDED"

    prim_res = client.primitives.waterfall_bridge(
        tables={
            "metrics": [
                {"period": "baseline", "sku": "EQ-001", "revenue": 1000.0, "cost": 650.0},
                {"period": "current", "sku": "EQ-001", "revenue": 1120.0, "cost": 790.0},
            ]
        },
        params={"baselinePeriod": "baseline", "currentPeriod": "current"},
        column_roles={"period": "period", "entity": "sku", "revenue": "revenue", "cost": "cost"},
    )
    assert prim_res.get("status") == "SUCCEEDED"

    value_types = client.list_value_types()
    vt_names = {vt.effective_name for vt in value_types}
    assert len(vt_names) == 17 and "mfg.torque_nm" in vt_names and "sys.cn_id_card" in vt_names

    converted_m = client.convert_unit("sys.length_mm", "sys.length_m", 2500.0)
    assert abs(converted_m.converted_value - 2.5) < 1e-6

    converted_sec = client.convert_unit("sys.duration_min", "sys.duration_sec", 90.0)
    assert abs(converted_sec.converted_value - 5400.0) < 1e-6
    # #endregion py-function-primitives

    # #region py-dx-async-searcharound
    # 4b. Lazy streaming pagination (iter_records), collection-level search_around, verify_schema & AsyncOntologyClient
    streamed_items = list(client.tck_equipment.iter_records(page_size=1))
    assert len(streamed_items) == 2, f"Expected 2 streamed items, got {len(streamed_items)}"

    high_orders = (
        client.tck_equipment
        .filter(TckEquipmentFields.status == "RUNNING")
        .search_around_equipment_work_orders()
        .filter(TckWorkOrderFields.severity == "HIGH")
        .fetch()
    )
    assert len(high_orders) == 1 and high_orders[0].wo_id == "WO-1001"

    schema_check = client.verify_schema()
    assert schema_check.matched is True

    async def run_async_dx_demo() -> dict[str, object]:
        async with AsyncOntologyClient(
            base_url=base_url,
            token=os.environ.get("LOAMBASE_TOKEN", "tck-admin-token"),
            workspace_id=workspace_id,
            tenant_id=tenant_id,
        ) as aclient:
            apage = await aclient.tck_equipment.fetch_page(page=1, page_size=10)
            assert apage.total == 2
            arisk = await aclient.tck_equipment.calc_equipment_risk_score("EQ-001", windowHours=24)
            assert arisk.level == "HIGH" and (arisk.riskScore or 0.0) >= 0.8
            async_ids: list[str] = []
            async for item in aclient.tck_equipment.iter_records(page_size=1):
                if item.equip_id:
                    async_ids.append(item.equip_id)
            assert len(async_ids) == 2
            asv = await aclient.verify_schema()
            assert asv.matched is True
            return {
                "asyncTotal": apage.total,
                "asyncRiskLevel": arisk.level,
                "asyncStreamed": len(async_ids),
                "asyncSchemaMatched": asv.matched,
            }

    async_summary = asyncio.run(run_async_dx_demo())
    # #endregion py-dx-async-searcharound

    # #region py-write-crud-batch
    # 5. Direct Governed CRUD, Sparse Patch (exclude_unset), Batch Write, Link/Unlink & Write Guards
    assert "health_grade" not in TckEquipmentCreate.model_fields

    client.tck_equipment.create(
        TckEquipmentCreate(
            equip_id="EQ-PY-W1",
            equip_name="Python 写回测试设备 W1",
            status="RUNNING",
            line_no=3,
            oee_pct=86.5,
        ),
        idempotency_key="py-write-create-w1",
    )
    created_w1 = client.tck_equipment.get("EQ-PY-W1")
    assert created_w1 is not None and created_w1.equip_id == "EQ-PY-W1"

    client.tck_equipment.update(
        "EQ-PY-W1",
        TckEquipmentUpdate(status="IDLE", oee_pct=83.0),
        idempotency_key="py-write-update-w1",
    )
    updated_w1 = client.tck_equipment.get("EQ-PY-W1")
    assert updated_w1 is not None
    assert updated_w1.status == "IDLE" and updated_w1.oee_pct == 83.0
    assert updated_w1.equip_name == "Python 写回测试设备 W1"

    upsert_res = client.tck_equipment.upsert(
        TckEquipmentCreate(
            equip_id="EQ-PY-W1",
            equip_name="Python 写回测试设备 W1",
            status="RUNNING",
            oee_pct=89.5,
        ),
        idempotency_key="py-write-upsert-w1",
    )
    assert upsert_res.affected_rows == 1 and upsert_res.snapshot is not None
    assert upsert_res.snapshot.oee_pct == 89.5

    atomic_batch = client.tck_equipment.batch_upsert(
        [
            TckEquipmentCreate(equip_id="EQ-PY-W2", equip_name="Python 批量设备 W2", status="RUNNING", oee_pct=87.0),
            TckEquipmentCreate(equip_id="EQ-PY-W3", equip_name="Python 批量设备 W3", status="IDLE", oee_pct=78.5),
        ],
        atomic=True,
        idempotency_key="py-write-batch-upsert",
    )
    assert atomic_batch.succeeded_count == 2 and atomic_batch.failed_count == 0

    partial_batch = client.tck_equipment.batch_write(
        "UPSERT",
        [
            BatchWriteItem(
                primary_key_value="EQ-PY-W4",
                properties=TckEquipmentCreate(
                    equip_id="EQ-PY-W4",
                    equip_name="Python 局部成功设备 W4",
                    status="RUNNING",
                    oee_pct=84.0,
                ),
            ),
            BatchWriteItem(
                primary_key_value="EQ-PY-W5",
                properties=TckEquipmentCreate(
                    equip_id="EQ-PY-W5",
                    equip_name="Python 越界设备 W5",
                    oee_pct=150.0,
                ),
            ),
        ],
        atomic=False,
    )
    assert partial_batch.succeeded_count == 1 and partial_batch.failed_count == 1

    client.tck_equipment.link_equipment_work_orders("EQ-PY-W1", "WO-PY-W1")
    linked_w1 = client.tck_equipment.traverse_equipment_work_orders("EQ-PY-W1")
    assert any(wo.wo_id == "WO-PY-W1" for wo in linked_w1.records)
    client.tck_equipment.unlink_equipment_work_orders("EQ-PY-W1", "WO-PY-W1")
    assert len(client.tck_equipment.traverse_equipment_work_orders("EQ-PY-W1").records) == 0

    # Governance write guards: read-only health_grade (400) & member-token write denial (403)
    caught_readonly_400 = False
    try:
        client.tck_equipment.create(
            {"equip_id": "EQ-PY-RO", "equip_name": "Readonly Guard", "health_grade": "A"}
        )
    except LoambaseApiError as exc:
        caught_readonly_400 = exc.status_code == 400
    assert caught_readonly_400, "Expected 400 LoambaseApiError when writing read-only health_grade"

    member_write_client = OntologyClient(
        base_url=base_url,
        token=member_token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
    )
    caught_member_403 = False
    try:
        member_write_client.tck_equipment.create(
            TckEquipmentCreate(equip_id="EQ-PY-DENY", equip_name="Denied Write")
        )
    except LoambaseApiError as exc:
        caught_member_403 = exc.status_code == 403
    assert caught_member_403, "Expected 403 LoambaseApiError for member-token write"

    # Clean up all temporary write records
    clean_res = client.tck_equipment.batch_delete(["EQ-PY-W2", "EQ-PY-W3", "EQ-PY-W4"], atomic=True)
    assert clean_res.succeeded_count == 3
    client.tck_equipment.delete("EQ-PY-W1")
    # #endregion py-write-crud-batch

    # #region py-metric-action-2pc
    # 6. Full Runtime Parity: Metrics (BASE + DERIVED), Action 2PC, MULTI_INSTANCE, ActionPlan & Tier 2
    base_metric = client.tck_equipment.evaluate_total_asset_value()
    assert base_metric.decimal_value == Decimal("1250000.75") and len(base_metric.rows) == 2

    derived_metric = client.tck_equipment.evaluate_avg_oee_pct()
    assert derived_metric.decimal_value == Decimal("74.85")

    val_res = client.tck_equipment.validate_dispatch_maintenance(
        "EQ-002", action_input, idempotency_key="py-act-val-001"
    )
    assert val_res.success is True
    dry_res = client.tck_equipment.dry_run_dispatch_maintenance(
        "EQ-002", action_input, idempotency_key="py-act-dry-001"
    )
    assert dry_res.status == "DRY_RUN"
    exec_res = client.tck_equipment.execute_dispatch_maintenance(
        "EQ-002", action_input, idempotency_key="py-act-exec-001"
    )
    assert exec_res.success is True and exec_res.status == "SUCCESS"

    staged_res = client.tck_equipment.stage_dispatch_maintenance(
        "EQ-002", action_input, idempotency_key="py-act-stage-001"
    )
    assert staged_res.status == "STAGED"
    rb_res = client.actions.rollback(str(staged_res.run_id))
    assert rb_res.status == "ROLLED_BACK"

    batch_act_res = client.tck_equipment.execute_batch_mark_status(
        ["EQ-001", "EQ-002"],
        TckEquipmentBatchMarkStatusInput(target_status="IDLE"),
        idempotency_key="py-act-batch-001",
    )
    assert batch_act_res.success is True and batch_act_res.status == "SUCCESS"

    staged_plan = client.actions.stage_plan(
        [
            {
                "objectName": "tck_equipment",
                "actionName": "dispatch_maintenance",
                "primaryKeyValue": "EQ-001",
                "input": {"priority": "MEDIUM", "reason": "Python ActionPlan step 1", "budget_limit_cny": "3000.00"},
            },
            {
                "objectName": "tck_equipment",
                "actionName": "batch_mark_status",
                "primaryKeyValues": ["EQ-001", "EQ-002"],
                "input": {"target_status": "IDLE"},
            },
        ],
        plan_name="py-preventive-plan",
        idempotency_key="py-plan-commit-001",
    )
    assert staged_plan.status == "STAGED" and staged_plan.stage_id
    committed_plan = client.actions.commit_plan(str(staged_plan.stage_id))
    assert committed_plan.status == "COMMITTED"

    staged_rb_plan = client.actions.stage_plan(
        [
            {
                "objectName": "tck_equipment",
                "actionName": "dispatch_maintenance",
                "primaryKeyValue": "EQ-002",
                "input": {"priority": "LOW", "reason": "Python ActionPlan rollback", "budget_limit_cny": "1500.00"},
            }
        ],
        plan_name="py-rollback-plan",
        idempotency_key="py-plan-rb-001",
    )
    rb_plan = client.actions.rollback_plan(str(staged_rb_plan.stage_id), reason="demo rollback")
    assert rb_plan.status == "ROLLED_BACK"

    dmn_res = client.decision.evaluate("equip_overheat_guard", {"input": {"spindleTempC": 82.0}})
    assert dmn_res.get("verdict") == "BLOCK"
    can_write = client.permissions.can("OBJECT", "tck_equipment", "WRITE")
    assert can_write is True

    uploaded = client.media.upload(
        "tck_equipment",
        "EQ-001",
        "manual_doc",
        "py-check.txt",
        b"Python media check",
        "text/plain",
    )
    assert uploaded.get("assetId") and uploaded.get("bindingId")
    client.media.unbind("tck_equipment", "EQ-001", str(uploaded["bindingId"]))
    # #endregion py-metric-action-2pc

    # #region py-security-cls
    # 7. WS_MEMBER 3-PII CLS masking check + 403 cross-tenant error guard
    member_client = OntologyClient(
        base_url=base_url,
        token=member_token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
    )
    masked_page = member_client.tck_equipment.fetch_page(page=1, page_size=5)
    masked_rows = masked_page.records
    assert masked_rows[0].owner_phone == "***"
    assert masked_rows[0].owner_email == "***"
    assert masked_rows[0].operator_id_card == "***"
    assert masked_page.format_field(masked_rows[0].owner_phone, TckEquipment.Cols.owner_phone) == "•••"

    tenant_b_client = OntologyClient(
        base_url=base_url,
        token=tenant_b_token,
        workspace_id=workspace_id,
        tenant_id="tenant-2",
    )
    caught_403 = False
    try:
        tenant_b_client.tck_equipment.fetch(page=1, page_size=5)
    except LoambaseApiError as exc:
        caught_403 = exc.status_code == 403
    assert caught_403, "Expected 403 LoambaseApiError for cross-tenant request"
    # #endregion py-security-cls

    print(
        json.dumps(
            {
                "ok": True,
                "spAuthOk": True,
                "valueTypeCount": len(VALUE_TYPE_META),
                "typedRunningCount": len(page.records),
                "totalCount": total_equipment_count,
                "sliceRows": df.height,
                "tsPoints": len(ts.series[0].points),
                "geoTotal": geo.total,
                "riskLevel": risk_out.level,
                "repoRiskLevel": repo_risk.level,
                "streamedCount": len(streamed_items),
                "searchAroundWoId": high_orders[0].wo_id,
                "schemaMatched": schema_check.matched,
                "asyncClientDemo": async_summary,
                "asyncFunctionStatus": async_run.status,
                "primitiveStatus": prim_res.get("status"),
                "convertedMeters": converted_m.converted_value,
                "convertedSeconds": converted_sec.converted_value,
                "crudPreservedName": updated_w1.equip_name,
                "partialBatch": {
                    "succeeded": partial_batch.succeeded_count,
                    "failed": partial_batch.failed_count,
                },
                "baseMetric": str(base_metric.decimal_value),
                "derivedMetric": str(derived_metric.decimal_value),
                "batchActionStatus": batch_act_res.status,
                "planCommittedStatus": committed_plan.status,
                "planRolledBackStatus": rb_plan.status,
                "dmnVerdict": dmn_res.get("verdict"),
                "canWrite": can_write,
                "uploadedAssetId": uploaded.get("assetId"),
                "maskedPii": [
                    masked_rows[0].owner_phone,
                    masked_rows[0].owner_email,
                    masked_rows[0].operator_id_card,
                ],
                "crossTenantBlocked": caught_403,
            }
        )
    )


if __name__ == "__main__":
    main()
