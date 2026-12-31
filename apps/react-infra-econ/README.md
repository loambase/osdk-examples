# React Infrastructure Economics Warroom (`apps/react-infra-econ`)

> Project economics stop-loss command center with multi-object batch queries, facets, counterfactual simulation, and media assets.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Batch Query & Facets · Counterfactual Simulation · CSV Export · Media · Action 2PC · RBAC & CLS |
| **SDK Package** | `@loambase/osdk-react@^0.2.0` (React 19 + Vite 6) |
| **CLI Generated Dir** | Domain manifest (`public/loambase.app.json`) + `createAutoTransport` |
| **Auth / Env** | Offline fixtures (`pnpm dev`); hosted Bridge via `pnpm dev:demo` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/actions-and-workflow |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli app dev --demo infra --upstream http://127.0.0.1:5173
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/App.tsx`](./src/App.tsx) — Batch queries, metrics, facets, actions & CLS-safe tables
- [`src/types.ts`](./src/types.ts) — Counterfactual simulation presets & domain models
- [`src/components/SdkGovernanceBar.tsx`](./src/components/SdkGovernanceBar.tsx) — RBAC, Export, Media, Workflow, Causal & Ask AI hooks
- [`public/loambase.app.json`](./public/loambase.app.json) — Custom App manifest (objects, metrics, actions, DMN)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
