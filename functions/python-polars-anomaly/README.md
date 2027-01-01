# Python Hosted Polars Anomaly Detector (`functions/python-polars-anomaly`)

> Polars Hosted Function reading governed Analytics Slices (`load_slice_from_payload`) and returning standard `BusinessDiffBuilder` plans.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Hosted Python Polars Function · Governed Analytics Slice · BusinessDiffBuilder |
| **SDK Package** | `loambase-osdk[polars]>=0.2.1` (Python 3.10+) |
| **CLI Generated Dir** | Manifest `function.yaml` (`detect_equipment_anomalies`) |
| **Auth / Env** | None for local `pytest`; sandboxed execution on deploy |
| **Site Guide** | https://loambase.com/zh/docs/osdk/guides/functions-and-ai · https://loambase.com/zh/docs/osdk/python |

## Quick Run

```bash
uv sync --extra dev
npx @loambase/osdk-cli function validate --dir .
uv run pytest -v
```

## File Index & Schema Contract

- [`function.yaml`](./function.yaml) — Simulation/analytics function manifest
- [`handler.py`](./handler.py) — Polars low-OEE outlier detection + `BusinessDiffBuilder` output
- [`test_handler.py`](./test_handler.py) — Inline columnar slice unit tests
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
