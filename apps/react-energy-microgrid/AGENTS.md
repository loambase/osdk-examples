# Energy Microgrid War Room (`energy_microgrid_warroom`)

- Package: `energy-microgrid-core-v1` (Workspace: `ws_energy_microgrid`)
- Visual Paradigm: Procedural 2.5D Isometric Energy Twin (pure Canvas) + 14:00 Cloud-Drop Red-Team Stress Toggle + 24h TOU Tariff Surfing Matrix + OMG FEEL Hard Guardrails (`Transformer <= 4,500 kW` & `BESS SoC in [15%, 92%]` & `0 min critical line downtime`).
- Strictly offline (`connect-src 'none'`, 0 external CDN, 0 direct fetch, 0 silent mock fallback in hosted mode).
- Programmatic director hook: `window.__ENERGY_DIRECTOR__`.

## Wave P0 + P1 Universal OSDK Hooks (v2.2)

- **Governed Hooks (`@loambase/osdk-react`)**: Prefer `useOntologyTimeSeries` (TSP), `useOntologyFunction(apiName, { async: true })` (long-running Python/TS functions + SSE push), `useReasoningBreakdown` / `useReasoningAttribution` / `useReasoningTrend` / `useReasoningGraph` / `useReasoningImpact` (Class-A zero-code reasoning), `useActionRuns`, `usePermissions` (`can(resourceType, resourceKey, perm)`), `useWorkflow`, and `useMediaAssets` over raw `window.loambase` or manual `fetch`.
- **Two-Layer Codegen**: Run `osdk generate --target bridge --agents-md --out ./src/generated` against a live workspace to emit strongly-typed `bridge-client.ts`, `.loambase/contract.json` (`v2.2`), and Layer-2 `src/generated/AGENTS.md`.
