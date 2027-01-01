# React Financial Contagion Galaxy (`apps/react-fin-contagion-galaxy`)

> Guarantee-chain contagion penetration warroom featuring Link traversal, schema inspection, and strict PII CLS masking.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Multi-Hop Link Traversal · Batch Query · Media · Action 2PC · Strict PII CLS Masking |
| **SDK Package** | `@loambase/osdk-react@^0.2.1` (React 19 + Vite 6) |
| **CLI Generated Dir** | Domain manifest (`public/loambase.app.json`) + `createAutoTransport` |
| **Auth / Env** | Offline fixtures (`pnpm dev`); hosted Bridge via `pnpm dev:demo` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/guides/security-and-errors |

## Quick Run

```bash
pnpm install
npx @loambase/osdk-cli app dev --demo finance --upstream http://127.0.0.1:5173
pnpm typecheck && pnpm build && pnpm dev
```

## File Index & Schema Contract

- [`src/App.tsx`](./src/App.tsx) — Batch queries, metrics, facets, actions & CLS-safe tables
- [`src/components/ActionClosurePanel.tsx`](./src/components/ActionClosurePanel.tsx) — CLS-safe PII display (`formatMaskedValue`) & staged actions
- [`src/components/SdkGovernanceBar.tsx`](./src/components/SdkGovernanceBar.tsx) — RBAC, Export, Media, Workflow, Causal & Ask AI hooks
- [`public/loambase.app.json`](./public/loambase.app.json) — Custom App manifest (objects, metrics, actions, DMN)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
