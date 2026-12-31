from __future__ import annotations

from handler import handler


def test_detects_low_oee_anomaly_from_inline_slice() -> None:
    payload = {
        "operatorId": "detect_equipment_anomalies",
        "params": {"oeeThreshold": 75.0},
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
    res = handler(payload)
    assert res["operatorId"] == "detect_equipment_anomalies"
    assert res["meta"]["totalRows"] == 2
    assert res["meta"]["anomalyCount"] == 1
    assert res["meta"]["anomalies"][0]["equip_id"] == "EQ-002"


def test_handles_empty_payload_gracefully() -> None:
    res = handler({"params": {"oeeThreshold": 80.0}, "records": []})
    assert res["meta"]["totalRows"] == 0
    assert res["meta"]["anomalyCount"] == 0
