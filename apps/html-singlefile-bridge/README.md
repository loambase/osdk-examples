# Zero-Build Single-File HTML Bridge (`apps/html-singlefile-bridge`)

> Zero-bundler single `index.html` custom app connecting to the sandbox host via `/__loambase/bridge.js` and `window.loambase`.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Zero-Build Host Bridge · Query · Action 2PC · CLS Masking |
| **SDK Package** | Vanilla ES2022 + `window.loambase` (`@loambase/osdk-cli@^0.2.0`) |
| **CLI Generated Dir** | None (zero-build runtime Bridge) |
| **Auth / Env** | None — sandbox injects session via `/__loambase/bridge.js` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/typescript · https://loambase.com/zh/docs/osdk/examples |

## Quick Run

```bash
python3 -m http.server 5173
npx @loambase/osdk-cli app dev --demo coldchain --upstream http://127.0.0.1:5173
npx @loambase/osdk-cli app deploy --dir .
```

## File Index & Schema Contract

- [`index.html`](./index.html) — Complete zero-build Bridge query, CLS-safe table & idempotent action UI
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
