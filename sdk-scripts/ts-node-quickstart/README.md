# TypeScript Node.js Quickstart (`sdk-scripts/ts-node-quickstart`)

> End-to-end server-side TypeScript quickstart using CLI-generated `OntologySdk`: Direct CRUD, Governed Batch Write, Link/Unlink, ActionPlan 2PC, Media upload/unbind, DMN & CLS.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | OAuth2 SP TokenProvider · 16 PropertyTypes & 17 ValueTypes · Extended Filters (27 ops) · Direct CRUD & Sparse Update · Governed Batch Write · Link/Unlink · Action & ActionPlan 2PC · Media Upload/Unbind · Function & DMN · CLS & 403 |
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

- [`src/generated/`](./src/generated/index.ts) — CLI-generated `OntologySdk`, `TckEquipmentCreateInput`/`UpdateInput`/`UpsertInput`, `TckEquipmentObject`, `VALUE_TYPE_META` & `AGENTS.md`
- [`src/index.ts`](./src/index.ts) — End-to-end typed query, Direct CRUD, atomic & partial batch write, Link/Unlink, multi-instance Action, ActionPlan 2PC, Media upload/unbind & CLS
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
