# React Cold-Chain 3D Geo Warroom (`apps/react-coldchain-geo`)

> Pharmaceutical cold-chain 3D geo emergency warroom with batch queries, metrics, facets, Action closure, and governance bar.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | 3D Geo Map · Batch Query & Facets · Metrics · Media · Action 2PC · Workflow · RBAC & CLS |
| **SDK Package** | `@loambase/osdk-react@^0.2.0` (React 19 + Vite 6) |
| **CLI Generated Dir** | Domain manifest (`public/loambase.app.json`) + `createAutoTransport` |
| **Auth / Env** | Offline fixtures (`pnpm dev`); hosted Bridge via `pnpm dev:demo` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/timeseries-geo-media |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli app dev --demo coldchain --upstream http://127.0.0.1:5173
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/App.tsx`](./src/App.tsx) — Batch queries, metrics, facets, actions & CLS-safe tables
- [`src/components/OfflineChinaGeo3D.tsx`](./src/components/OfflineChinaGeo3D.tsx) — 3D geo warehouse & hospital emergency map layer
- [`src/components/SdkGovernanceBar.tsx`](./src/components/SdkGovernanceBar.tsx) — RBAC, Export, Media, Workflow, Causal & Ask AI hooks
- [`public/loambase.app.json`](./public/loambase.app.json) — Custom App manifest (objects, metrics, actions, DMN)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
