from __future__ import annotations

from typing import Any, Dict, List, Optional
import polars as pl
from loambase_osdk import BusinessDiffBuilder, KpiDiffItem, PlanDraft, load_slice_from_payload


def handler(payload: Dict[str, Any], manifest: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Detect equipment OEE anomalies from a governed Loambase Analytics Slice using Polars."""
    params = payload.get("params") or {}
    threshold = float(params.get("oeeThreshold", payload.get("oeeThreshold", 75.0)))

    tables = payload.get("tables") or {}
    if "equipment" in tables:
        df = load_slice_from_payload(tables["equipment"])
    elif isinstance(payload.get("records"), list):
        df = pl.DataFrame(payload["records"]) if payload["records"] else pl.DataFrame()
    else:
        df = pl.DataFrame()

    total_rows = int(df.height)
    anomalies: List[Dict[str, Any]] = []
    mean_oee = 0.0

    if total_rows > 0 and "oee_pct" in df.columns:
        mean_val = df.select(pl.col("oee_pct").cast(pl.Float64).mean()).item()
        mean_oee = round(float(mean_val or 0.0), 2)
        flagged = df.filter(pl.col("oee_pct").cast(pl.Float64) < threshold)
        anomalies = flagged.to_dicts()

    anomaly_count = len(anomalies)
    projected_oee = round(min(100.0, mean_oee + (8.0 if anomaly_count > 0 else 0.0)), 2)

    result = (
        BusinessDiffBuilder(
            operator_id=str(payload.get("operatorId") or "detect_equipment_anomalies"),
            domain=str((manifest or {}).get("domain") or "manufacturing"),
            title="Equipment OEE Anomaly Detection",
            summary=f"Evaluated {total_rows} equipment rows; detected {anomaly_count} below {threshold}% OEE.",
        )
        .add_plan(
            PlanDraft(
                plan_id="plan_maintenance_dispatch",
                label="Dispatch Preventive Maintenance",
                summary="Target anomalous equipment below OEE threshold for immediate calibration",
                recommended=True,
                kpi_diffs=[
                    KpiDiffItem("mean_oee_pct", "Average OEE", mean_oee, projected_oee, "%"),
                    KpiDiffItem("anomaly_count", "Anomalous Equipment", float(anomaly_count), 0.0, "units"),
                ],
            )
        )
        .with_meta(
            totalRows=total_rows,
            anomalyCount=anomaly_count,
            threshold=threshold,
            anomalies=anomalies,
        )
        .build()
    )
    return result
