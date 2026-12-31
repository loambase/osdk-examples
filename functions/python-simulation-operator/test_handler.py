from __future__ import annotations

from handler import handler


def test_generates_three_plans_and_staged_action() -> None:
    res = handler(
        {
            "operatorId": "simulate_line_rebalance",
            "params": {"targetOeePct": 85.0, "maxOvertimeHours": 4.0},
            "tables": {
                "equipment": {
                    "transportMode": "INLINE_COLUMNAR",
                    "columns": ["equip_id", "status", "oee_pct"],
                    "inlineColumns": {
                        "equip_id": ["EQ-001", "EQ-002"],
                        "status": ["RUNNING", "FAULT"],
                        "oee_pct": [88.5, 61.2],
                    },
                }
            },
        }
    )
    assert res["recommendedPlanId"] == "plan_balanced"
    assert len(res["planComparisons"]) == 3
    assert len(res["stagedActions"]) == 1
    assert res["stagedActions"][0]["primaryKeyValue"] == "EQ-002"
    assert len(res["warnings"]) == 1
