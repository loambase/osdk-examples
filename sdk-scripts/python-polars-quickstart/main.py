from __future__ import annotations

import asyncio
import json
import os
import time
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
    TckWorkOrderCreate,
    TckWorkOrderFields,
    VALUE_TYPE_META,
)


def _is_action_success(status: str | None) -> bool:
    return (status or "").upper() in ("SUCCESS", "SUCCEEDED", "COMMITTED")


def _restore_baseline_equipment(client: OntologyClient) -> None:
    client.tck_equipment.update(
        "EQ-001",
        TckEquipmentUpdate(status="RUNNING", notes_rich="<p>主轴高精度校准完成</p>"),
    )
    client.tck_equipment.update(
        "EQ-002",
        TckEquipmentUpdate(status="FAULT", notes_rich="<p>待换保护镜片</p>"),
    )


def main() -> None:
    base_url = os.environ.get("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
    token_url = os.environ.get("LOAMBASE_TOKEN_URL", f"{base_url.rstrip('/')}/api/v1/iam/oauth/token")
    admin_token = os.environ.get("LOAMBASE_TOKEN", "")
    member_token = os.environ.get("LOAMBASE_MEMBER_TOKEN", "member-token")
    tenant_b_token = os.environ.get("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token")
    workspace_id = os.environ.get("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
    tenant_id = os.environ.get("LOAMBASE_TENANT_ID", "tenant-1")
    tenant_b_id = os.environ.get("LOAMBASE_TENANT_B_ID", "tenant-2")
    analytics_url = (
        os.environ.get("FOUNDRY_ANALYTICS_ENGINE_BASE_URL")
        or os.environ.get("LOAMBASE_ANALYTICS_URL")
        or base_url
    )
    analytics_token = (
        os.environ.get("FOUNDRY_ANALYTICS_ENGINE_INTERNAL_TOKEN")
        or os.environ.get("LOAMBASE_ANALYTICS_INTERNAL_TOKEN")
        or ""
    )
    run_tag = os.environ.get("LOAMBASE_RUN_TAG") or hex(int(time.time() * 1000))[2:]

    # #region py-init-query
    # 0. Zero-Trust Auth: Service Principal OAuth2 client_credentials (read/compute plane)
    #    + User PAT (write/Action plane, falling back to Service Principal if LOAMBASE_TOKEN is unset)
    sp_provider = ServicePrincipalTokenProvider(
        token_url=token_url,
        client_id=os.environ.get("LOAMBASE_CLIENT_ID", "python-analytics-job"),
        client_secret=os.environ.get("LOAMBASE_CLIENT_SECRET", "demo-secret"),
        tenant_id=tenant_id,
    )
    sp_client = OntologyClient.from_env(
        env={
            "LOAMBASE_BASE_URL": base_url,
            "LOAMBASE_WORKSPACE_ID": workspace_id,
            "LOAMBASE_TENANT_ID": tenant_id,
        },
        token_provider=sp_provider,
        analytics_url=analytics_url,
        analytics_token=analytics_token,
    )
    sv = sp_client.verify_schema()
    assert sv.matched is True, f"Schema drift detected: {sv.message}"
    sp_probe = sp_client.tck_equipment.fetch(page=1, page_size=5)
    assert len(sp_probe) >= 1, "Expected Service Principal read query to return equipment"

    client = (
        OntologyClient.from_env(
            env={
                "LOAMBASE_BASE_URL": base_url,
                "LOAMBASE_TOKEN": admin_token,
                "LOAMBASE_WORKSPACE_ID": workspace_id,
                "LOAMBASE_TENANT_ID": tenant_id,
            },
            analytics_url=analytics_url,
            analytics_token=analytics_token,
        )
        if admin_token
        else sp_client
    )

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
    assert str(eq.commissioned_date or "").startswith("2024-03-15")
    assert str(eq.last_heartbeat_at or "").startswith("2026-12-30")
    assert eq.tags == ["bottleneck", "cnc-5axis"]
    assert isinstance(eq.spec_payload, dict) and eq.spec_payload.get("vendor") == "Shenyang-CNC"
    assert isinstance(eq.location_point, GeoPoint) and eq.location_point.type == "Point"
    assert isinstance(eq.safety_zone, GeoShape) and eq.safety_zone.type == "Polygon"
    assert isinstance(eq.owner_phone, str) and eq.owner_phone.startswith("138") and eq.owner_phone.endswith("8001")
    assert isinstance(eq.owner_email, str) and "@example.com" in eq.owner_email
    assert isinstance(eq.operator_id_card, str) and eq.operator_id_card.startswith("4201") and eq.operator_id_card.endswith("1234")
    assert eq.twin_portal_url == "https://twin.example.com/equip/EQ-001"

    # Verify MEDIA_REF (manual_doc) & MEDIA_LIST (inspection_photos) via governed Media API
    bound_media = client.media.list("tck_equipment", "EQ-001")
    assert len(bound_media) >= 1, "Expected governed media bindings on EQ-001"
    has_manual_binding = any(m.get("propertyApiName") == "manual_doc" for m in bound_media)
    photo_bindings = sum(1 for m in bound_media if m.get("propertyApiName") == "inspection_photos")
    assert has_manual_binding or bool(eq.manual_doc), "Expected manual_doc MEDIA_REF binding on EQ-001"
    assert photo_bindings >= 2 or len(eq.inspection_photos or []) >= 2, "Expected >= 2 inspection_photos on EQ-001"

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

    # Extended Typed Field operators: ilike, ARRAY contains, geo_bbox, ts_has_data, ts_agg_compare
    ilike_rows = client.tck_equipment.filter(
        TckEquipmentFields.equip_name.ilike("%龙门%")
        & TckEquipmentFields.tags.contains("cnc-5axis")
    ).fetch()
    assert len(ilike_rows) == 1 and ilike_rows[0].equip_id == "EQ-001"

    geo_filter_rows = client.tck_equipment.filter(
        TckEquipmentFields.location_point.geo_bbox(114.30, 30.59, 114.31, 30.595)
    ).fetch()
    assert len(geo_filter_rows) == 1 and geo_filter_rows[0].equip_id == "EQ-001"

    ts_filter_rows = client.tck_equipment.filter(
        TckEquipmentFields.spindle_temp_ts.ts_has_data()
        & TckEquipmentFields.spindle_temp_ts.ts_agg_compare("MAX", "GTE", 50.0)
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
    # 3. Strongly-typed Time-Series (with start_time/end_time) & Geo accessors on generated TckEquipmentSet
    ts = client.tck_equipment.spindle_temp_ts.points(
        primary_keys=["EQ-001"],
        start_time="2026-01-01T00:00:00Z",
        end_time="2027-01-01T00:00:00Z",
    )
    assert len(ts.series) == 1 and len(ts.series[0].points) == 3
    assert ts.series[0].points[0].float_value == 48.2

    geo = client.tck_equipment.location_point.in_bbox(114.0, 30.0, 115.0, 31.0)
    assert geo.total >= 1 and len(geo.records) >= 1
    assert isinstance(geo.records[0], TckEquipment)
    assert any(r.equip_id == "EQ-001" for r in geo.records)
    # #endregion py-timeseries-geo

    # #region py-function-primitives
    # 4. Functions on Objects (instance + ObjectSet) + Async Function polling + Analytics Primitive + ValueTypes
    risk_out = eq.calc_equipment_risk_score(CalcEquipmentRiskScoreParams(windowHours=24))
    assert isinstance(risk_out, CalcEquipmentRiskScoreOutput)
    assert risk_out.level == "HIGH" and (risk_out.riskScore or 0.0) >= 0.8

    repo_risk = sp_client.tck_equipment.calc_equipment_risk_score("EQ-001", windowHours=24)
    assert isinstance(repo_risk, CalcEquipmentRiskScoreOutput)
    assert repo_risk.level == "HIGH" and (repo_risk.riskScore or 0.0) >= 0.8

    async_job = client.functions.calc_equipment_risk_score(
        CalcEquipmentRiskScoreInput(equipId="EQ-002", windowHours=24),
        async_mode=True,
    )
    async_run = client.wait_for_function_run(
        str(async_job.effective_run_id),
        timeout_s=15.0,
        poll_interval_s=0.3,
    )
    assert async_run.status in ("SUCCEEDED", "SUCCESS"), f"Unexpected async function status: {async_run.status}"

    prim_res = client.primitives.waterfall_bridge(
        tables={
            "facts": {
                "alias": "facts",
                "transportMode": "INLINE_COLUMNAR",
                "columns": ["planned_hours", "breakdown_loss", "changeover_loss"],
                "inlineColumns": {
                    "planned_hours": [100.0, 120.0],
                    "breakdown_loss": [12.0, 18.0],
                    "changeover_loss": [6.0, 9.0],
                },
                "rowCount": 2,
            }
        },
        params={
            "totalLabel": "Planned Hours",
            "netLabel": "Effective Hours",
            "lossColumns": [
                {"key": "breakdown", "col": "breakdown_loss", "label": "Breakdown Loss"},
                {"key": "changeover", "col": "changeover_loss", "label": "Changeover Loss"},
            ],
            "unitValueCny": 500.0,
        },
        column_roles={"total_budget": "planned_hours"},
    )
    assert (
        prim_res.get("schemaType") == "WATERFALL_BRIDGE"
        or prim_res.get("status") == "SUCCEEDED"
    ), f"Unexpected waterfall_bridge response: {prim_res}"
    if prim_res.get("schemaType") == "WATERFALL_BRIDGE":
        assert prim_res["summary"]["totalBudget"] == 220.0
        assert prim_res["summary"]["netValue"] == 175.0
        assert len(prim_res["data"]["steps"]) == 4

    value_types = client.list_value_types()
    vt_names = {vt.effective_name for vt in value_types}
    assert len(vt_names) == 17 and "mfg.torque_nm" in vt_names and "sys.cn_id_card" in vt_names

    converted_sec = client.convert_unit("sys.duration_min", "sys.duration_sec", 90.0)
    assert abs(converted_sec.converted_value - 5400.0) < 1e-6

    converted_cny = client.convert_unit("sys.currency_usd", "sys.currency_cny", 100.0)
    assert abs(converted_cny.converted_value - 720.0) < 1e-6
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
            token=admin_token or "tck-admin-token",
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
    # 5. Direct Governed CRUD, Duplicate PK (409), ValueType (400), Sparse Patch,
    #    Atomic Rollback, Partial Batch, Real Link/Unlink & Write Guards
    assert "health_grade" not in TckEquipmentCreate.model_fields

    pk1 = f"EQ-PY-W1-{run_tag}"
    pk2 = f"EQ-PY-W2-{run_tag}"
    pk3 = f"EQ-PY-W3-{run_tag}"
    pk4 = f"EQ-PY-W4-{run_tag}"
    pk5 = f"EQ-PY-W5-{run_tag}"
    pk_atom = f"EQ-PY-ATOM-{run_tag}"
    wo_pk = f"WO-PY-W1-{run_tag}"

    updated_w1_name = ""
    partial_summary = {"succeeded": 0, "failed": 0}
    atomic_rollback_verified = False

    try:
        client.tck_equipment.create(
            TckEquipmentCreate(
                equip_id=pk1,
                equip_name="Python 写回测试设备 W1",
                status="RUNNING",
                line_no=3,
                oee_pct=86.5,
                spindle_torque_nm=350.0,
                unit_cost_cny=Decimal("950000.50"),
                is_critical=True,
                commissioned_date="2025-06-01",
                last_heartbeat_at="2026-06-15T10:00:00Z",
                tags=["py-crud", "cnc-5axis"],
                spec_payload={"powerKw": 30.5, "vendor": "OSDK-Py-Test"},
                location_point=GeoPoint(type="Point", coordinates=(114.306, 30.593)),
                safety_zone=GeoShape(
                    type="Polygon",
                    coordinates=[[[114.3, 30.59], [114.31, 30.59], [114.31, 30.6], [114.3, 30.6], [114.3, 30.59]]],
                ),
            ),
            idempotency_key=f"py-write-create-{pk1}",
        )
        created_w1 = client.tck_equipment.get(pk1)
        assert created_w1 is not None and created_w1.equip_id == pk1

        # Duplicate PK create rejected (409)
        caught_dup_409 = False
        try:
            client.tck_equipment.create(TckEquipmentCreate(equip_id="EQ-001", equip_name="Duplicate PK Guard"))
        except LoambaseApiError as exc:
            caught_dup_409 = exc.status_code == 409
        assert caught_dup_409, "Expected 409 LoambaseApiError on duplicate PK create"

        # ValueType constraint violation rejected (400)
        caught_vt_400 = False
        try:
            client.tck_equipment.create(
                TckEquipmentCreate(equip_id=f"EQ-PY-VT-{run_tag}", equip_name="ValueType Guard", oee_pct=150.0)
            )
        except LoambaseApiError as exc:
            caught_vt_400 = exc.status_code == 400
        assert caught_vt_400, "Expected 400 LoambaseApiError on oee_pct=150 ValueType violation"

        client.tck_equipment.update(
            pk1,
            TckEquipmentUpdate(status="IDLE", oee_pct=83.0),
            idempotency_key=f"py-write-update-{pk1}",
        )
        updated_w1 = client.tck_equipment.get(pk1)
        assert updated_w1 is not None
        assert updated_w1.status == "IDLE" and updated_w1.oee_pct == 83.0
        assert updated_w1.equip_name == "Python 写回测试设备 W1"
        updated_w1_name = updated_w1.equip_name

        upsert_res = client.tck_equipment.upsert(
            TckEquipmentCreate(
                equip_id=pk1,
                equip_name="Python 写回测试设备 W1",
                status="RUNNING",
                oee_pct=89.5,
            ),
            idempotency_key=f"py-write-upsert-{pk1}",
        )
        assert upsert_res.affected_rows == 1 and upsert_res.snapshot is not None
        assert upsert_res.snapshot.oee_pct == 89.5

        atomic_batch = client.tck_equipment.batch_upsert(
            [
                TckEquipmentCreate(equip_id=pk2, equip_name="Python 批量设备 W2", status="RUNNING", oee_pct=87.0),
                TckEquipmentCreate(equip_id=pk3, equip_name="Python 批量设备 W3", status="IDLE", oee_pct=78.5),
            ],
            atomic=True,
            idempotency_key=f"py-write-batch-upsert-{run_tag}",
        )
        assert atomic_batch.succeeded_count == 2 and atomic_batch.failed_count == 0

        # Atomic batch rollback proof: valid item 0 + duplicate PK EQ-001 -> must fail AND roll back item 0
        caught_atomic_rb = False
        try:
            client.tck_equipment.batch_write(
                "CREATE",
                [
                    BatchWriteItem(
                        primary_key_value=pk_atom,
                        properties=TckEquipmentCreate(
                            equip_id=pk_atom,
                            equip_name="Python Atomic Rollback Probe",
                            status="RUNNING",
                            oee_pct=85.0,
                        ),
                    ),
                    BatchWriteItem(
                        primary_key_value="EQ-001",
                        properties=TckEquipmentCreate(
                            equip_id="EQ-001",
                            equip_name="Duplicate EQ-001 Triggers Rollback",
                            status="RUNNING",
                            oee_pct=80.0,
                        ),
                    ),
                ],
                atomic=True,
            )
        except LoambaseApiError as exc:
            caught_atomic_rb = exc.status_code in (409, 400)
        assert caught_atomic_rb, "Expected atomic batch CREATE with duplicate PK to fail"
        atom_rows = client.tck_equipment.filter(TckEquipmentFields.equip_id == pk_atom).fetch()
        assert len(atom_rows) == 0, "Expected atomic rollback to leave 0 rows for item 0"
        atomic_rollback_verified = True

        partial_batch = client.tck_equipment.batch_write(
            "UPSERT",
            [
                BatchWriteItem(
                    primary_key_value=pk4,
                    properties=TckEquipmentCreate(
                        equip_id=pk4,
                        equip_name="Python 局部成功设备 W4",
                        status="RUNNING",
                        oee_pct=84.0,
                    ),
                ),
                BatchWriteItem(
                    primary_key_value=pk5,
                    properties=TckEquipmentCreate(
                        equip_id=pk5,
                        equip_name="Python 越界设备 W5",
                        oee_pct=150.0,
                    ),
                ),
            ],
            atomic=False,
        )
        assert partial_batch.succeeded_count == 1 and partial_batch.failed_count == 1
        partial_summary = {"succeeded": partial_batch.succeeded_count, "failed": partial_batch.failed_count}

        # Create real target tck_work_order before link -> traverse -> unlink -> delete
        client.tck_work_order.create(
            TckWorkOrderCreate(
                wo_id=wo_pk,
                equip_id=pk1,
                severity="HIGH",
                estimated_cost=Decimal("1200.00"),
                planned_duration_min=60.0,
                assignee_email="ops@example.com",
            )
        )
        client.tck_equipment.link_equipment_work_orders(pk1, wo_pk)
        linked_w1 = client.tck_equipment.traverse_equipment_work_orders(pk1)
        assert any(wo.wo_id == wo_pk for wo in linked_w1.records)
        client.tck_equipment.unlink_equipment_work_orders(pk1, wo_pk)
        client.tck_work_order.delete(wo_pk)
        assert len(client.tck_equipment.traverse_equipment_work_orders(pk1).records) == 0

        # Governance write guards: read-only health_grade (400) & member-token write denial (403)
        caught_readonly_400 = False
        try:
            client.tck_equipment.create(
                {"equip_id": f"EQ-PY-RO-{run_tag}", "equip_name": "Readonly Guard", "health_grade": "A"}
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
                TckEquipmentCreate(equip_id=f"EQ-PY-DENY-{run_tag}", equip_name="Denied Write")
            )
        except LoambaseApiError as exc:
            caught_member_403 = exc.status_code == 403
        assert caught_member_403, "Expected 403 LoambaseApiError for member-token write"
    finally:
        try:
            client.tck_work_order.delete(wo_pk)
        except Exception:
            pass
        try:
            client.tck_equipment.batch_delete([pk2, pk3, pk4, pk_atom], atomic=True)
        except Exception:
            pass
        try:
            client.tck_equipment.delete(pk1)
        except Exception:
            pass
    # #endregion py-write-crud-batch

    # #region py-metric-action-2pc
    # 6. Full Runtime Parity: Metrics (BASE + DERIVED), Action 2PC, Idempotency 409, MULTI_INSTANCE, ActionPlan & Tier 2
    base_metric = client.tck_equipment.evaluate_total_asset_value()
    assert base_metric.decimal_value is not None and base_metric.decimal_value > Decimal("0")
    if len(base_metric.rows) == 1:
        assert base_metric.decimal_value == Decimal("2110001.00")
    else:
        assert base_metric.decimal_value == Decimal("1250000.75") and len(base_metric.rows) == 2

    derived_metric = client.tck_equipment.evaluate_avg_oee_pct()
    assert derived_metric.decimal_value is not None
    assert abs(derived_metric.decimal_value - Decimal("74.85")) < Decimal("0.01")

    batch_act_status = ""
    committed_plan_status = ""
    rb_plan_status = ""
    try:
        exec_idem_key = f"py-act-exec-{run_tag}"
        val_res = client.tck_equipment.validate_dispatch_maintenance(
            "EQ-002", action_input, idempotency_key=exec_idem_key
        )
        assert val_res.success is True
        dry_res = client.tck_equipment.dry_run_dispatch_maintenance(
            "EQ-002", action_input, idempotency_key=exec_idem_key
        )
        assert dry_res.status == "DRY_RUN"
        exec_res = client.tck_equipment.execute_dispatch_maintenance(
            "EQ-002", action_input, idempotency_key=exec_idem_key
        )
        assert exec_res.success is True and _is_action_success(exec_res.status)
        assert exec_res.run_id
        run_status = client.actions.get_run_status(str(exec_res.run_id))
        assert _is_action_success(run_status.status)

        # 409 Idempotency-Key conflict: same idempotency_key with different reason payload
        caught_conflict_409 = False
        try:
            client.tck_equipment.execute_dispatch_maintenance(
                "EQ-002",
                TckEquipmentDispatchMaintenanceInput(
                    priority="LOW",
                    reason="Conflicting payload reusing py idempotency key",
                    budget_limit_cny=Decimal("1000.00"),
                ),
                idempotency_key=exec_idem_key,
            )
        except LoambaseApiError as exc:
            caught_conflict_409 = exc.status_code == 409
        assert caught_conflict_409, "Expected 409 LoambaseApiError on Idempotency-Key conflict"

        staged_res = client.tck_equipment.stage_dispatch_maintenance(
            "EQ-002", action_input, idempotency_key=f"py-act-stage-{run_tag}"
        )
        assert staged_res.status == "STAGED"
        rb_res = client.actions.rollback(str(staged_res.run_id))
        assert rb_res.status == "ROLLED_BACK"

        batch_act_res = client.tck_equipment.execute_batch_mark_status(
            ["EQ-001", "EQ-002"],
            TckEquipmentBatchMarkStatusInput(target_status="IDLE"),
            idempotency_key=f"py-act-batch-{run_tag}",
        )
        assert batch_act_res.success is True and _is_action_success(batch_act_res.status)
        batch_act_status = str(batch_act_res.status)
        _restore_baseline_equipment(client)

        staged_plan = client.actions.stage_plan(
            [
                {
                    "objectName": "tck_equipment",
                    "actionName": "dispatch_maintenance",
                    "primaryKeyValue": "EQ-002",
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
            idempotency_key=f"py-plan-commit-{run_tag}",
        )
        assert staged_plan.status == "STAGED" and staged_plan.stage_id
        committed_plan = client.actions.commit_plan(str(staged_plan.stage_id))
        assert committed_plan.status == "COMMITTED"
        committed_plan_status = str(committed_plan.status)
        _restore_baseline_equipment(client)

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
            idempotency_key=f"py-plan-rb-{run_tag}",
        )
        rb_plan = client.actions.rollback_plan(str(staged_rb_plan.stage_id), reason="demo rollback")
        assert rb_plan.status == "ROLLED_BACK"
        rb_plan_status = str(rb_plan.status)
    finally:
        _restore_baseline_equipment(client)

    dmn_res = client.decision.evaluate(
        "equip_overheat_guard",
        object_id="EQ-001",
        evidence_overrides={"spindleTempC": 82.0},
    )
    assert (
        dmn_res.verdict == "BLOCK"
        or dmn_res.status == "GATE_SHORT_CIRCUIT"
        or bool(dmn_res.gate_triggered)
    ), f"Expected DMN overheat guardrail block, got {dmn_res}"
    can_write = client.permissions.can("OBJECT", "tck_equipment", "WRITE")
    assert can_write is True

    # Upload & unbind temp media on EQ-002 so EQ-001's seeded manual_doc binding remains untouched
    uploaded = client.media.upload(
        "tck_equipment",
        "EQ-002",
        "manual_doc",
        f"py-check-{run_tag}.txt",
        f"Python media check {run_tag}".encode("utf-8"),
        "text/plain",
        sync_index=False,
    )
    assert uploaded.get("assetId")
    if uploaded.get("bindingId"):
        client.media.unbind("tck_equipment", "EQ-002", str(uploaded["bindingId"]))
    # #endregion py-metric-action-2pc

    # #region py-security-cls
    # 7. WS_MEMBER RLS + 3-PII CLS masking check + 403 cross-tenant error guard
    member_client = OntologyClient(
        base_url=base_url,
        token=member_token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
    )
    masked_page = member_client.tck_equipment.fetch_page(page=1, page_size=5)
    assert masked_page.total == 1 and len(masked_page.records) == 1
    masked_rows = masked_page.records
    assert masked_rows[0].equip_id == "EQ-001" and masked_rows[0].status == "RUNNING"
    assert "owner_phone" in masked_page.masked_properties
    assert "owner_email" in masked_page.masked_properties
    assert "operator_id_card" in masked_page.masked_properties
    assert masked_rows[0].owner_phone and masked_rows[0].owner_phone not in ("13800138001", "NaN")
    assert masked_rows[0].owner_email and masked_rows[0].owner_email not in ("lead.a1@example.com", "NaN")
    assert masked_rows[0].operator_id_card and masked_rows[0].operator_id_card not in ("420106199001011234", "NaN")
    safe_phone = masked_page.format_field(masked_rows[0].owner_phone, TckEquipment.Cols.owner_phone)
    assert safe_phone and safe_phone not in ("13800138001", "NaN")

    tenant_b_client = OntologyClient(
        base_url=base_url,
        token=tenant_b_token,
        workspace_id=workspace_id,
        tenant_id=tenant_b_id,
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
                "primitiveSchemaOrStatus": prim_res.get("schemaType") or prim_res.get("status"),
                "convertedSeconds": converted_sec.converted_value,
                "convertedCny": converted_cny.converted_value,
                "crudPreservedName": updated_w1_name,
                "atomicRollbackVerified": atomic_rollback_verified,
                "partialBatch": partial_summary,
                "baseMetric": str(base_metric.decimal_value),
                "derivedMetric": str(derived_metric.decimal_value),
                "batchActionStatus": batch_act_status,
                "planCommittedStatus": committed_plan_status,
                "planRolledBackStatus": rb_plan_status,
                "dmnVerdict": dmn_res.verdict or dmn_res.status,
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
