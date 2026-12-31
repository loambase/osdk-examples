from __future__ import annotations

from typing import Any, Dict, Optional
import polars as pl
from loambase_osdk import BusinessDiffBuilder, KpiDiffItem, PlanDraft, load_slice_from_payload


def handler(payload: Dict[str, Any], manifest: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Counterfactual simulation operator: compares 3 capacity rebalance plans over
    governed equipment slices and recommends staged maintenance/rebalance actions.
    """
    params = payload.get("params") or {}
    target_oee = float(params.get("targetOeePct", 85.0))
    max_overtime = float(params.get("maxOvertimeHours", 4.0))

    tables = payload.get("tables") or {}
    if "equipment" in tables:
        df = load_slice_from_payload(tables["equipment"])
    elif isinstance(payload.get("records"), list):
        df = pl.DataFrame(payload["records"]) if payload["records"] else pl.DataFrame()
    else:
        df = pl.DataFrame()

    if df.height > 0 and "oee_pct" in df.columns:
        base_oee = round(float(df.select(pl.col("oee_pct").cast(pl.Float64).mean()).item() or 0.0), 2)
        bottlenecks = df.filter(pl.col("oee_pct").cast(pl.Float64) < target_oee).sort("oee_pct").to_dicts()
    else:
        base_oee = 72.0
        bottlenecks = []

    base_throughput = round(base_oee * 12.5, 1)
    conservative_oee = round(min(96.0, base_oee + 6.5), 2)
    balanced_oee = round(min(98.0, max(target_oee, base_oee + 11.2)), 2)
    aggressive_oee = round(min(99.0, balanced_oee + min(3.5, max_overtime * 0.8)), 2)

    builder = (
        BusinessDiffBuilder(
            operator_id=str(payload.get("operatorId") or "simulate_line_rebalance"),
            domain=str((manifest or {}).get("domain") or "manufacturing"),
            title="Production Line Rebalance What-If Comparison",
            summary=(
                f"Evaluated {df.height} machines ({len(bottlenecks)} below {target_oee}% target OEE) "
                "across 3 counterfactual plans."
            ),
        )
        .add_plan(
            PlanDraft(
                plan_id="plan_conservative",
                label="Plan A · Targeted Calibration (Zero Overtime)",
                summary="Calibrate lowest-OEE machine during scheduled changeover without overtime.",
                recommended=False,
                kpi_diffs=[
                    KpiDiffItem("avg_oee_pct", "Average OEE", base_oee, conservative_oee, "%"),
                    KpiDiffItem("daily_units", "Daily Output", base_throughput, round(conservative_oee * 12.5, 1), "units"),
                    KpiDiffItem("overtime_cost", "Overtime Cost", 0.0, 0.0, "CNY", polarity="LOWER_IS_BETTER"),
                ],
            )
        )
        .add_plan(
            PlanDraft(
                plan_id="plan_balanced",
                label="Plan B · Bottleneck Maintenance + Load Shift (Recommended)",
                summary="Dispatch preventive maintenance on bottleneck asset and rebalance 15% WIP to parallel CNC.",
                recommended=True,
                kpi_diffs=[
                    KpiDiffItem("avg_oee_pct", "Average OEE", base_oee, balanced_oee, "%"),
                    KpiDiffItem("daily_units", "Daily Output", base_throughput, round(balanced_oee * 12.5, 1), "units"),
                    KpiDiffItem("overtime_cost", "Overtime Cost", 0.0, 3200.0, "CNY", polarity="LOWER_IS_BETTER"),
                ],
            )
        )
        .add_plan(
            PlanDraft(
                plan_id="plan_aggressive",
                label="Plan C · Full Overtime Rush",
                summary="Maximize output with overtime shifts; triggers spindle thermal risk warning.",
                recommended=False,
                kpi_diffs=[
                    KpiDiffItem("avg_oee_pct", "Average OEE", base_oee, aggressive_oee, "%"),
                    KpiDiffItem("daily_units", "Daily Output", base_throughput, round(aggressive_oee * 12.5, 1), "units"),
                    KpiDiffItem("overtime_cost", "Overtime Cost", 0.0, round(max_overtime * 2400.0, 1), "CNY", polarity="LOWER_IS_BETTER"),
                ],
            )
        )
    )

    if bottlenecks:
        top = bottlenecks[0]
        equip_id = str(top.get("equip_id") or "EQ-002")
        builder.add_staged_action(
            plan_id="plan_balanced",
            object_name="tck_equipment",
            action_name="dispatch_maintenance",
            display_label=f"Dispatch Preventive Maintenance ({equip_id})",
            primary_key_value=equip_id,
            input_payload={
                "priority": "HIGH",
                "reason": f"Simulation Plan B bottleneck recovery (OEE={top.get('oee_pct')}%)",
            },
            risk_level="LOW",
        )

    if max_overtime > 3.0:
        builder.add_warning("Plan C exceeds 3h overtime threshold; verify spindle thermal DMN guardrail before commit.")

    return builder.with_meta(
        evaluatedMachines=df.height,
        bottleneckCount=len(bottlenecks),
        targetOeePct=target_oee,
    ).build()
