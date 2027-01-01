# React 19 Minimal Starter (`apps/react-starter`)

> Minimal React 19 + Vite app consuming real CLI-generated Bridge types (`TckEquipment`, `VALUE_TYPE_META`, enum labels & single/multi-instance Action inputs).

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | CLI Bridge Types · Isomorphic Transport · Query & Metric · Time-Series · Hosted Function · Single & Multi-Instance Batch Actions · RBAC & CLS |
| **SDK Package** | `@loambase/osdk-react@^0.2.0` (React 19 + Vite 6) |
| **CLI Generated Dir** | `src/generated/` (`--lang typescript --target bridge`) |
| **Auth / Env** | Offline fixtures (`pnpm dev`); zero-token Bridge via `osdk app dev` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/types-and-valuetypes |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang typescript --target bridge --out ./src/generated
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/generated/`](./src/generated/index.ts) — CLI-generated Bridge interfaces, enum labels, action/function I/O & `VALUE_TYPE_META`
- [`src/App.tsx`](./src/App.tsx) — React hooks (`useOntologyQuery/Metric/TimeSeries/Function/Action`), multi-select `batch_mark_status`, `usePermissions` & `formatMaskedValue`
- [`src/fixtures.ts`](./src/fixtures.ts) — Typed offline `TckEquipment` & `TckWorkOrder` fixture dataset
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
