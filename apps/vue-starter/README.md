# Vue 3 Composition API Starter (`apps/vue-starter`)

> Vue 3 + Vite app consuming real CLI-generated Bridge types (`TckEquipment`, `TckWorkOrder`, `VALUE_TYPE_META`) with 9 OSDK composables and multi-select batch actions.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | CLI Bridge Types · 9 Vue Composables · Query & Aggregate · 1:N Traverse · Time-Series · Single & Multi-Instance Batch Actions · RBAC & CLS |
| **SDK Package** | `@loambase/osdk-vue@^0.2.0` (Vue 3.5 + Vite 6) |
| **CLI Generated Dir** | `src/generated/` (`--lang typescript --target bridge`) |
| **Auth / Env** | Offline fixtures (`pnpm dev`); zero-token Bridge via `osdk app dev` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/query-and-traverse |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang typescript --target bridge --out ./src/generated
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/generated/`](./src/generated/index.ts) — CLI-generated Bridge types, `TckEquipmentStatusLabels`, `VALUE_TYPE_META` & action inputs
- [`src/App.vue`](./src/App.vue) — 9 Vue composables (Query, Aggregate, Traverse, Metric, TimeSeries, Function, single & batch Actions, Permissions, HostContext)
- [`src/fixtures.ts`](./src/fixtures.ts) — Typed offline `TckEquipment` & `TckWorkOrder` fixture dataset
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
