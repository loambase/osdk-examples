# AGENTS.md — fin-contagion-galaxy-warroom

- Domain: Corporate Finance & Group Credit Risk Contagion (`fin-contagion-core-v1`, workspace `ws_fin_contagion`)
- Transport: `@loambase/osdk-react` (`createAutoTransport` — host mode strictly uses `window.loambase` Bridge v2; zero external CDN; zero direct external fetch; zero silent mock fallback).
- CLS Security: All `FinPerson` PII columns (`id_card_no`, `mobile_phone`, `personal_bank_acct`, `home_address`) are rendered via `formatMaskedValue()` with zero `NaN` leakage.
- Director Hook: `window.__FIN_DIRECTOR__` exposes `goToAct(1..4)`, `setZoomLevel`, `setDominoDay`, `setStrategy`, `toggleSurgery`, `setClsPreview`, `setPlaying`, `setClean`, `triggerStagePlan`.

## Wave P0 + P1 Universal OSDK Hooks (v2.2)

- **Governed Hooks (`@loambase/osdk-react`)**: Prefer `useOntologyTimeSeries` (TSP), `useOntologyFunction(apiName, { async: true })` (long-running Python/TS functions + SSE push), `useReasoningBreakdown` / `useReasoningAttribution` / `useReasoningTrend` / `useReasoningGraph` / `useReasoningImpact` (Class-A zero-code reasoning), `useActionRuns`, `usePermissions` (`can(resourceType, resourceKey, perm)`), `useWorkflow`, and `useMediaAssets` over raw `window.loambase` or manual `fetch`.
- **Two-Layer Codegen**: Run `osdk generate --target bridge --agents-md --out ./src/generated` against a live workspace to emit strongly-typed `bridge-client.ts`, `.loambase/contract.json` (`v2.2`), and Layer-2 `src/generated/AGENTS.md`.
