# AGENTS.md — Loambase OSDK Examples Contract & Guardrails (`v0.2.0`)

Read [`schema/README.md`](./schema/README.md) and [`llms.txt`](./llms.txt) before generating, editing, or reviewing code in `osdk-examples`.

## 1. Single-Source-of-Truth Schema & CLI Codegen Contract

- Canonical schema: [`schema/ontology-schema.json`](./schema/ontology-schema.json) (2 objects, all 16 physical PropertyTypes + Enum/Derived, 15 system + 2 custom ValueTypes = 17, 27 filter operators).
- **Never hand-edit generated directories**: regenerate via `npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json ...`.
- Real CLI-generated directories verified byte-for-byte in CI:
  - TypeScript HTTP: `sdk-scripts/ts-node-quickstart/src/generated/`, `sdk-scripts/ts-node-enterprise-workflow/src/generated/`
  - TypeScript Bridge: `apps/react-starter/src/generated/`, `apps/vue-starter/src/generated/`
  - Python: `sdk-scripts/python-polars-quickstart/generated_sdk/` (also imported by `notebooks/polars-ontology-analysis.ipynb`)
  - Java 17 (Boot 3): `sdk-scripts/java-spring-boot-quickstart/src/main/java/com/loambase/examples/generated/`
  - Java 8 (Boot 2.7): `sdk-scripts/java-spring-boot2-quickstart/src/main/java/com/loambase/examples/boot2/generated/`
  - Go 1.22+: `sdk-scripts/go-quickstart/generated/ontology/`, `sdk-scripts/go-webhook-worker/generated/ontology/`

## 2. Eight Cross-Language Anti-Hallucination Rules (Mandatory)

1. **CLI-Generated Typed-First by Default**: Import generated clients, object models, enums, `VALUE_TYPE_META` / `ValueTypes.ALL` / `ValueTypeMetaByName`, Action inputs, and Function I/O types rather than hand-writing schema DTOs. Keep manual DTOs strictly for non-schema projections (e.g. custom `GROUP BY` rows or Action `result_json`).
2. **Exact Decimal / Monetary Types**: `string` (TypeScript), `Decimal` (Python), `BigDecimal` (Java), `json.Number` (Go) — never binary float.
3. **27 Backend Filter Operators**: Use native runtime filter builders (`ilike`, `geoBbox`, `tsAggCompare`, etc.) across all 4 languages — never hand-concat SQL or raw wire JSON.
4. **CLS Masking (`maskedProperties`)**: Always handle masked PII fields (`owner_phone`, `owner_email`, `operator_id_card`) via `formatMaskedValue` (React/Vue), `osdk.FormatMaskedField` (Go), or `page.formatField(raw, field)` (Java).
5. **Governed Actions**: Always pass deterministic `idempotencyKey` (`Idempotency-Key` header) and handle HTTP 409 conflicts (`osdk.IsConflict` / `LoambaseException.isConflict()`).
6. **Python Exact Accessor Names**: `client.tck_equipment.spindle_temp_ts.points(...)` / `ObjectSet.timeseries(prop).points(...)` and `client.tck_equipment.location_point.in_bbox(...)`.
7. **Java Constructors & Targets**: Wrap `LoambaseClient` with `new OntologyClient(client)`; JDK 17 uses record accessors (`eq.equipId()`) and Boot 3 starter; JDK 8 uses POJO getters (`eq.getEquipId()`) / builders and `loambase-osdk-spring-boot2-starter`.
8. **Go Exact ActionResult Field**: `ActionResult.ActionRunID` (NOT `RunID`), and use `osdk.WithIdempotencyKey(...)` on generated `*Actions` methods.

## 3. Repository Hygiene & Authoritative Links

- **Zero Secret Leaks / Public Registry Only**: Never commit PAT tokens, RFC1918 IPs, local env files, or relative parent paths.
- **Site Guides**: https://loambase.com/en/docs/osdk/guides/types-and-valuetypes | https://loambase.com/en/docs/osdk/examples | https://loambase.com/en/docs/osdk/scenarios-and-matrix
- **Language Docs & APIs**: https://loambase.com/en/docs/osdk/{typescript,python,java,go} | https://loambase.com/en/docs/osdk/{typescript,python,java,go}/api
- **REST & AI Indexes**: https://loambase.com/en/docs/osdk/rest-api | https://loambase.com/openapi-osdk-public.json | https://loambase.com/llms-osdk.txt | https://loambase.com/llms-api.txt
