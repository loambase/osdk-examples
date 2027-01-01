# Python Polars & Analytics Quickstart (`sdk-scripts/python-polars-quickstart`)

> Pydantic v2 + Polars + native `AsyncOntologyClient` quickstart: `from_env()`, `verify_schema()`, Typed Property Predicates (`==`, `>=`, `&`), Functions on Objects, `iter_records()`, `search_around`, CRUD, Batch Write, ActionPlan 2PC & Slices.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | OAuth2 SP & from_env() · verify_schema() · 16 PropertyTypes & 17 ValueTypes · Typed Property Predicates (27 ops) · Functions on Objects (Instance & ObjectSet) · Lazy iter_records() & search_around · Native AsyncOntologyClient · Direct CRUD & Sparse Update · Governed Batch Write · Link/Unlink · BASE/DERIVED Metrics · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · Polars Slices & Primitives · CLS & 403 |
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

- [`generated_sdk/`](./generated_sdk/__init__.py) — CLI-generated `OntologyClient`, `AsyncOntologyClient`, `TckEquipmentFields`, `TckEquipment`/`Create`/`Update`, `CalcEquipmentRiskScoreParams`, `VALUE_TYPE_META` & `AGENTS_PYTHON.md`
- [`main.py`](./main.py) — End-to-end `from_env()`, `verify_schema()`, operator predicates, Functions on Objects, `iter_records()`, `search_around`, `AsyncOntologyClient`, CRUD/batch write, ActionPlan 2PC, Polars slices & CLS
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
