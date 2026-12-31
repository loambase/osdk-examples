# Python Polars & Analytics Quickstart (`sdk-scripts/python-polars-quickstart`)

> Pydantic v2 + Polars quickstart using CLI-generated `OntologyClient`: all 16 PropertyTypes, 17 ValueTypes, `FilterExpr` (27 ops), Slices, Time-Series, Geo, Primitives & CLS.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | OAuth2 SP · 16 PropertyTypes & 17 ValueTypes · FilterExpr (27 ops) · Polars Slices · Time-Series & Geo · Unit Conversion · Hosted Functions & Primitives · CLS & 403 |
| **SDK Package** | `loambase-osdk[polars]>=0.2.0` (Python 3.10+) |
| **CLI Generated Dir** | `generated_sdk/` (`--lang python --agents-md`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/python · https://loambase.com/zh/docs/osdk/guides/timeseries-geo-media |

## Quick Run

```bash
uv sync
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang python --agents-md --out ./generated_sdk
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token uv run python main.py
```

## File Index & Schema Contract

- [`generated_sdk/`](./generated_sdk/__init__.py) — CLI-generated `OntologyClient`, `TckEquipment`, `TckWorkOrder`, `VALUE_TYPE_META` & `AGENTS_PYTHON.md`
- [`main.py`](./main.py) — End-to-end typed Pydantic/Polars query, slice, time-series, geo, functions, primitives & CLS script
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
