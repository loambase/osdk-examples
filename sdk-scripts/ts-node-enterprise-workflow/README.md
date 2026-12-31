# TypeScript Enterprise Modules (`sdk-scripts/ts-node-enterprise-workflow`)

> Universal server modules on CLI-generated `OntologySdk`: RBAC, Batch Query, Facets, CSV Export, Explain, Geo, Media, Async Function, Workflow & Causal Attribution.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | RBAC · Batch Query & Facets · CSV Export & Explain · Geo View · Media Stream · Async Function · Workflow Approval · Causal Attribution |
| **SDK Package** | `@loambase/osdk-runtime@^0.2.0` (Node 20+ / TS 5.7) |
| **CLI Generated Dir** | `src/generated/` (`--lang typescript --target http`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/actions-and-workflow |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang typescript --target http --out ./src/generated
pnpm typecheck && LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token pnpm start
```

## File Index & Schema Contract

- [`src/generated/`](./src/generated/index.ts) — CLI-generated `OntologySdk`, `TckEquipmentFields`, `CalcEquipmentRiskScoreInput` & `VALUE_TYPE_META`
- [`src/index.ts`](./src/index.ts) — RBAC, batch/facets/export/explain, Geo/Media, `executeAndWait`, Workflow & Reasoning
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
