# TypeScript Node.js Quickstart (`sdk-scripts/ts-node-quickstart`)

> End-to-end server-side TypeScript quickstart using CLI-generated `OntologySdk`: `fromEnv()`, `verifySchema()`, Palantir `$where` predicates, Functions on Objects, lazy `iterate()`, `searchAround`, Direct CRUD, Batch Write, ActionPlan 2PC & CLS.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | OAuth2 SP & fromEnv() · verifySchema() · 16 PropertyTypes & 17 ValueTypes · Palantir $where Predicates (27 ops) · Functions on Objects (Instance & Repository) · Lazy iterate() & searchAround · Direct CRUD & Sparse Update · Governed Batch Write · Link/Unlink · Action & ActionPlan 2PC · Media Upload/Unbind · DMN · CLS & 403 |
| **SDK Package** | `@loambase/osdk-runtime@^0.2.0` (Node 20+ / TS 5.7) |
| **CLI Generated Dir** | `src/generated/` (`--lang typescript --target http --agents-md`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_CLIENT_ID`, `LOAMBASE_CLIENT_SECRET`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/actions-and-workflow |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang typescript --target http --agents-md --out ./src/generated
pnpm typecheck && LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token pnpm start
```

## File Index & Schema Contract

- [`src/generated/`](./src/generated/index.ts) — CLI-generated `OntologySdk`, `$where` typed maps, `TckEquipmentObject`, `CalcEquipmentRiskScoreParams`, `VALUE_TYPE_META` & `AGENTS.md`
- [`src/index.ts`](./src/index.ts) — End-to-end `fromEnv()`, `verifySchema()`, `$where` queries, instance Functions on Objects, `iterate()`, `searchAround`, CRUD/batch write, ActionPlan 2PC, Media upload/unbind & CLS
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
