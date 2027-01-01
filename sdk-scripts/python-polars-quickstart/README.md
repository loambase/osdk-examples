# Python Polars & Analytics Quickstart (`sdk-scripts/python-polars-quickstart`)

> Pydantic v2 + Polars quickstart with full Runtime parity: Direct CRUD, Governed Batch Write, Link/Unlink, Metrics, Action & ActionPlan 2PC, DMN, RBAC, Media upload/unbind & Slices.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | OAuth2 SP TokenProvider · 16 PropertyTypes & 17 ValueTypes · FilterExpr (27 ops) · PageResult/Count/Aggregate/Traverse · Direct CRUD & Sparse Update · Governed Batch Write · Link/Unlink · BASE/DERIVED Metrics · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · Polars Slices & Primitives · CLS & 403 |
| **SDK Package** | `loambase-osdk[polars]>=0.2.0` (Python 3.10+) |
| **CLI Generated Dir** | `generated_sdk/` (`--lang python --agents-md`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_CLIENT_ID`, `LOAMBASE_CLIENT_SECRET`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/python · https://loambase.com/zh/docs/osdk/guides/timeseries-geo-media |

## Quick Run

```bash
uv sync
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang python --agents-md --out ./generated_sdk
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token uv run python main.py
```

## File Index & Schema Contract

- [`generated_sdk/`](./generated_sdk/__init__.py) — CLI-generated `OntologyClient`, `TckEquipment`/`Create`/`Update`, `TckWorkOrder`, typed Metrics/Actions, `VALUE_TYPE_META` & `AGENTS_PYTHON.md`
- [`main.py`](./main.py) — End-to-end Pydantic/Polars query, Direct CRUD, batch write, Link/Unlink, Metrics, Action & ActionPlan 2PC, DMN/RBAC/Media upload, slices & CLS
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
