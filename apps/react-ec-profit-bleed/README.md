# React E-Commerce Profit Bleed Warroom (`apps/react-ec-profit-bleed`)

> Fake-bestseller margin bleed anatomy room with SKU aggregations, causal Sankey breakdown, and staged stop-bleed tickets.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Causal Sankey Attribution · Aggregations & Metrics · Counterfactual Simulation · Action 2PC · CLS |
| **SDK Package** | `@loambase/osdk-react@^0.2.1` (React 19 + Vite 6) |
| **CLI Generated Dir** | Domain manifest (`public/loambase.app.json`) + `createAutoTransport` |
| **Auth / Env** | Offline fixtures (`pnpm dev`); hosted Bridge via `pnpm dev:demo` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/query-and-traverse |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli app dev --demo ecommerce --upstream http://127.0.0.1:5173
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/App.tsx`](./src/App.tsx) — Batch queries, metrics, facets, actions & CLS-safe tables
- [`src/components/MarginBleedSankey.tsx`](./src/components/MarginBleedSankey.tsx) — Causal margin-bleed Sankey & root-cause anatomy
- [`src/components/SdkGovernanceBar.tsx`](./src/components/SdkGovernanceBar.tsx) — RBAC, Export, Media, Workflow, Causal & Ask AI hooks
- [`public/loambase.app.json`](./public/loambase.app.json) — Custom App manifest (objects, metrics, actions, DMN)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
