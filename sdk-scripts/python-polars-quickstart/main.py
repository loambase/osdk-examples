from __future__ import annotations

import json
import os
from decimal import Decimal

import httpx
import polars as pl
from loambase_osdk import FilterExpr, GeoPoint, GeoShape, LoambaseApiError

from generated_sdk import (
    CalcEquipmentRiskScoreInput,
    CalcEquipmentRiskScoreOutput,
    OntologyClient,
    TckEquipment,
    TckEquipmentDispatchMaintenanceInput,
    TckWorkOrder,
    VALUE_TYPE_META,
)


def fetch_service_principal_token(base_url: str) -> str:
    with httpx.Client(timeout=15.0, trust_env=False) as http:
        resp = http.post(
            f"{base_url.rstrip('/')}/oauth/token",
            json={
                "grant_type": "client_credentials",
                "client_id": "python-analytics-job",
                "client_secret": "demo-secret",
            },
        )
        resp.raise_for_status()
        token = resp.json().get("access_token")
        assert token, "Expected access_token from /oauth/token"
        return str(token)


def main() -> None:
    base_url = os.environ.get("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
    token = os.environ.get("LOAMBASE_TOKEN", "tck-admin-token")
    member_token = os.environ.get("LOAMBASE_MEMBER_TOKEN", "member-token")
    tenant_b_token = os.environ.get("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token")
    workspace_id = os.environ.get("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
    tenant_id = os.environ.get("LOAMBASE_TENANT_ID", "tenant-1")

    # #region py-init-query
    # 0. Service Principal OAuth2 exchange + CLI-generated OntologyClient
    sp_token = fetch_service_principal_token(base_url)
    assert len(sp_token) > 0

    client = OntologyClient(
        base_url=base_url,
        token=token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
        analytics_url=base_url,
    )

    # Assert ALL 17 generated semantic ValueTypes (15 system + 2 custom)
    assert len(VALUE_TYPE_META) == 17, f"Expected 17 ValueTypes, got {len(VALUE_TYPE_META)}"
    assert VALUE_TYPE_META["mfg.torque_nm"].unit == "N·m"
    assert VALUE_TYPE_META["mfg.torque_nm"].dimension == "TORQUE"
    assert VALUE_TYPE_META["mfg.work_order_severity"].polarity == "LOWER_IS_BETTER"
    assert VALUE_TYPE_META["sys.currency_cny"].unit == "¥"
    assert VALUE_TYPE_META["sys.currency_usd"].unit == "$"
    assert VALUE_TYPE_META["sys.duration_min"].unit == "min"

    # 1. Strongly-typed FilterExpr + order_by query via generated client.tck_equipment
    typed_rows = (
        client.tck_equipment.filter(
            FilterExpr.and_(
                FilterExpr.eq(TckEquipment.Cols.status, "RUNNING"),
                FilterExpr.gte(TckEquipment.Cols.oee_pct, 80),
            )
        )
        .order_by(TckEquipment.Cols.oee_pct, "DESC")
        .fetch(page=1, page_size=20)
    )
    assert len(typed_rows) == 1, f"Expected 1 RUNNING equipment, got {len(typed_rows)}"
    eq = typed_rows[0]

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

    # Extended FilterExpr operators: ilike, geo_bbox, ts_agg_compare
    ilike_rows = client.tck_equipment.filter(FilterExpr.ilike(TckEquipment.Cols.equip_name, "%龙门%")).fetch()
    assert len(ilike_rows) == 1 and ilike_rows[0].equip_id == "EQ-001"

    geo_filter_rows = client.tck_equipment.filter(
        FilterExpr.geo_bbox(TckEquipment.Cols.location_point, 114.30, 30.59, 114.31, 30.595)
    ).fetch()
    assert len(geo_filter_rows) == 1 and geo_filter_rows[0].equip_id == "EQ-001"

    ts_filter_rows = client.tck_equipment.filter(
        FilterExpr.ts_agg_compare(TckEquipment.Cols.spindle_temp_ts, "MAX", "GTE", 50.0)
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
    # 4. Strongly-typed Hosted Function (sync + async) + Built-in Analytics Primitive + ValueTypes & Unit Conversions
    risk_out = client.functions.calc_equipment_risk_score(
        CalcEquipmentRiskScoreInput(equipId="EQ-001", windowHours=24)
    )
    assert isinstance(risk_out, CalcEquipmentRiskScoreOutput)
    assert risk_out.level == "HIGH" and (risk_out.riskScore or 0.0) >= 0.8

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

    # #region py-security-cls
    # 5. WS_MEMBER 3-PII CLS masking check + 403 cross-tenant error guard
    member_client = OntologyClient(
        base_url=base_url,
        token=member_token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
    )
    masked_rows = member_client.tck_equipment.fetch(page=1, page_size=5)
    assert masked_rows[0].owner_phone == "***"
    assert masked_rows[0].owner_email == "***"
    assert masked_rows[0].operator_id_card == "***"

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
                "typedRunningCount": len(typed_rows),
                "sliceRows": df.height,
                "tsPoints": len(ts.series[0].points),
                "geoTotal": geo.total,
                "riskLevel": risk_out.level,
                "asyncFunctionStatus": async_run.status,
                "primitiveStatus": prim_res.get("status"),
                "convertedMeters": converted_m.converted_value,
                "convertedSeconds": converted_sec.converted_value,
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
