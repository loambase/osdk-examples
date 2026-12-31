# AGENTS.md — Loambase OSDK Examples Contract

When editing or extending examples in this repository:

1. **Zero Secret Leaks**: Never commit real PAT tokens, private RFC1918 IP addresses, or internal credentials. Use environment variables (`LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID`).
2. **Public Registry Dependencies Only**: Never use monorepo workspace links or relative parent-directory file paths. Pin public SemVer versions of `@loambase/osdk-*`, `loambase-osdk`, `com.loambase.osdk:*`, and `github.com/loambase/loambase-osdk-go`.
3. **CLS Masking Safety**: Always format potentially masked fields via `formatMaskedValue` (React/Vue/Go) or `PageResult.formatMaskedValue` (Java) so `"***"` and `"sha256:..."` values never render `NaN` or crash.
4. **Offline Fixture Discipline**: Custom apps must use `createAutoTransport({ fixtures })` so hosted iframes and `osdk app dev` always use the governed Bridge transport and never silently fall back to fixtures on live errors.
5. **Governed Action Safety**: Always pass deterministic `idempotencyKey` values and demonstrate `validate` / `dryRun` before mutating state.
