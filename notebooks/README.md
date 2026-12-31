# Jupyter Polars & Time-Series Notebook (`notebooks`)

> Interactive Jupyter notebook consuming the CLI-generated `generated_sdk` (`OntologyClient`, `TckEquipment`, `CalcEquipmentRiskScoreInput`).

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Jupyter Lab · CLI-Generated Python Models · Polars Analytics Slices · Time-Series · Hosted Functions |
| **SDK Package** | `loambase-osdk[polars]>=0.2.0` + Jupyter (Python 3.10+) |
| **CLI Generated Dir** | Imports `../sdk-scripts/python-polars-quickstart/generated_sdk/` |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/python · https://loambase.com/zh/docs/osdk/guides/timeseries-geo-media |

## Quick Run

```bash
cd ../sdk-scripts/python-polars-quickstart && uv sync
npx @loambase/osdk-cli generate --schema ../schema/ontology-schema.json --lang python --agents-md --out ../sdk-scripts/python-polars-quickstart/generated_sdk
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token jupyter lab polars-ontology-analysis.ipynb
```

## File Index & Schema Contract

- [`polars-ontology-analysis.ipynb`](./polars-ontology-analysis.ipynb) — Polars slice KPIs (`TckEquipment.Cols`), spindle temp peaks & typed Risk Function
- **Schema & 27-Operator Contract**: [`schema/README.md`](../schema/README.md)
