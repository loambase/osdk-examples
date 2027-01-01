# Python Counterfactual Simulation Operator (`functions/python-simulation-operator`)

> 3-plan counterfactual rebalance `SIMULATION_OPERATOR` (`simulate_line_rebalance`) emitting KPI diffs, warnings, and staged actions.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Counterfactual Simulation Operator · 3-Plan KPI Diff · Staged Action Recommendations |
| **SDK Package** | `loambase-osdk[polars]>=0.2.1` (Python 3.10+) |
| **CLI Generated Dir** | Manifest `function.yaml` (`simulate_line_rebalance`) |
| **Auth / Env** | None for local `pytest`; sandboxed execution on deploy |
| **Site Guide** | https://loambase.com/zh/docs/osdk/guides/functions-and-ai · https://loambase.com/zh/docs/osdk/python |

## Quick Run

```bash
uv sync --extra dev
npx @loambase/osdk-cli function validate --dir .
uv run pytest -v
```

## File Index & Schema Contract

- [`function.yaml`](./function.yaml) — Counterfactual `SIMULATION_OPERATOR` manifest
- [`handler.py`](./handler.py) — 3-plan Polars comparison (`PlanDraft`, `KpiDiffItem`, `add_staged_action`)
- [`test_handler.py`](./test_handler.py) — Unit tests verifying 3 plans, recommended plan & staged action
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
