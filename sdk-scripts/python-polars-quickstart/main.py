from __future__ import annotations

import json
import os
import polars as pl
from loambase_osdk import LoambaseClient


def main() -> None:
    base_url = os.environ.get("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
    token = os.environ.get("LOAMBASE_TOKEN", "tck-admin-token")
    workspace_id = os.environ.get("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
    tenant_id = os.environ.get("LOAMBASE_TENANT_ID", "tenant-1")

    client = LoambaseClient(
        base_url=base_url,
        token=token,
        workspace_id=workspace_id,
        tenant_id=tenant_id,
    )

    # 1. Filtered ontology query
    records = client.query_object("tck_equipment", where={"status": "RUNNING"}, page=1, page_size=20)
    assert len(records) == 1, f"Expected 1 RUNNING equipment, got {len(records)}"
    assert records[0]["equip_id"] == "EQ-001"
    assert str(records[0]["unit_cost_cny"]) == "1250000.75"

    # 2. Export governed analytics slice -> Polars DataFrame
    slice_vo = client.export_slice("tck_equipment")
    df = client.slice_to_polars(slice_vo)
    assert isinstance(df, pl.DataFrame) and df.height == 2, f"Unexpected slice height: {df.height}"

    # 3. Time-Series Property query
    ts = client.query_timeseries("tck_equipment", "spindle_temp_ts", primary_keys=["EQ-001"])
    series = ts.get("series") or []
    assert len(series) == 1 and len(series[0]["points"]) == 3

    # 4. Geo query
    geo = client.query_geo("tck_equipment", "location_point", operation="BBOX", bbox=[114.0, 30.0, 115.0, 31.0])
    assert int(geo.get("total", 0)) >= 1

    # 5. ValueTypes catalog
    value_types = client.list_value_types()
    vt_names = {vt.get("name") or vt.get("apiName") for vt in value_types}
    assert "sys.currency_cny" in vt_names and "sys.phone_cn" in vt_names

    print(
        json.dumps(
            {
                "ok": True,
                "runningCount": len(records),
                "sliceRows": df.height,
                "tsPoints": len(series[0]["points"]),
                "geoTotal": geo.get("total"),
                "valueTypesCount": len(value_types),
            }
        )
    )


if __name__ == "__main__":
    main()
