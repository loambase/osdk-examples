# TypeScript Hosted Function (`functions/ts-risk-scoring`)

> Zero-dependency ESM Hosted Ontology Function (`calc_equipment_risk_score`) with deterministic scoring and `node:test` unit suite.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Hosted TypeScript/ESM Function · Sandboxed Execution · Deterministic Risk Scoring |
| **SDK Package** | Node 20+ ESM (zero runtime deps) · deploy via `@loambase/osdk-cli@^0.2.0` |
| **CLI Generated Dir** | Manifest `function.yaml` (matches `calc_equipment_risk_score` in schema) |
| **Auth / Env** | None for local unit tests; sandboxed execution on deploy |
| **Site Guide** | https://loambase.com/zh/docs/osdk/guides/functions-and-ai · https://loambase.com/zh/docs/osdk/typescript |

## Quick Run

```bash
node --test
npx @loambase/osdk-cli function validate --dir .
npx @loambase/osdk-cli function deploy --dir .
```

## File Index & Schema Contract

- [`function.yaml`](./function.yaml) — Function manifest & JSON Schema I/O contract
- [`handler.mjs`](./handler.mjs) — Deterministic equipment risk scoring handler
- [`handler.test.mjs`](./handler.test.mjs) — Offline `node:test` suite
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
