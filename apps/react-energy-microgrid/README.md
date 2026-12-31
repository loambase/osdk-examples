# React Energy Microgrid 2.5D Warroom (`apps/react-energy-microgrid`)

> PV + BESS + EV microgrid 2.5D dispatch warroom with tariff aggregations, demand-penalty metrics, and BESS dispatch actions.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | 2.5D Dispatch Canvas · Aggregations & Metrics · Counterfactual Simulation · Action 2PC · RBAC & CLS |
| **SDK Package** | `@loambase/osdk-react@^0.2.0` (React 19 + Vite 6) |
| **CLI Generated Dir** | Domain manifest (`public/loambase.app.json`) + `createAutoTransport` |
| **Auth / Env** | Offline fixtures (`pnpm dev`); hosted Bridge via `pnpm dev:demo` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/functions-and-ai |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli app dev --demo energy --upstream http://127.0.0.1:5173
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/App.tsx`](./src/App.tsx) — Batch queries, metrics, facets, actions & CLS-safe tables
- [`src/components/IsometricMicrogrid25D.tsx`](./src/components/IsometricMicrogrid25D.tsx) — 2.5D microgrid dispatch canvas & TOU matrix
- [`src/components/SdkGovernanceBar.tsx`](./src/components/SdkGovernanceBar.tsx) — RBAC, Export, Media, Workflow, Causal & Ask AI hooks
- [`public/loambase.app.json`](./public/loambase.app.json) — Custom App manifest (objects, metrics, actions, DMN)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
