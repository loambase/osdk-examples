# Loambase OSDK Canonical Contract Schema (`schema/ontology-schema.json`)

> Single source of truth for all 9 CLI-generated core examples in `osdk-examples` (`v0.2.1`).
> Verified byte-for-byte on every release by the CLI Codegen Freshness Gate.

## 1. Objects, Links, Metrics, Actions, DMN & Functions

| Kind | API Name | Key Details |
| :--- | :--- | :--- |
| **ObjectType** | `tck_equipment` | Primary key `equip_id`; 31 properties covering all **16 physical PropertyTypes**, Enum (`status`), Derived readonly (`health_grade`), 3 PII fields (`owner_phone`, `owner_email`, `operator_id_card`), Time-Series (`spindle_temp_ts`), GeoPoint/GeoShape, MediaRef/MediaList |
| **ObjectType** | `tck_work_order` | Primary key `wo_id`; 6 properties covering custom controlled enum (`mfg.work_order_severity`), Decimal (`estimated_cost`), duration (`sys.duration_min`), and PII (`assignee_email`) |
| **LinkType** | `equipment_work_orders` | `ONE_TO_MANY` (`tck_equipment` → `tck_work_order`) |
| **Metrics** | `total_asset_value` (BASE `SUM`), `avg_oee_pct` (DERIVED) | Evaluated via typed repository / metric invokers |
| **Actions** | `dispatch_maintenance` (`SINGLE_INSTANCE`, includes `budget_limit_cny: DECIMAL`), `batch_mark_status` (`MULTI_INSTANCE`) | Full 2PC lifecycle (`validate` / `dryRun` / `execute` / `stage` / `commit` / `rollback`) |
| **Decision Model** | `equip_overheat_guard` | `GUARDRAIL` on `tck_equipment` |
| **Functions** | `calc_equipment_risk_score` (`OBJECT`-scoped on `tck_equipment`, `GENERAL`), `simulate_line_rebalance` (`GLOBAL`, `SIMULATION_OPERATOR`) | Object-scoped Functions on Objects (instance / `Ref` / Repository calls with PK-stripped `*Params`) & global typed I/O in all 4 languages |

## 2. All 16 Physical PropertyTypes (+ Enum & Derived)

| Physical Type | Schema Property Example(s) | TS | Python | Java 17 / 8 | Go |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `STRING` | `equip_id`, `status` (**Enum**), `health_grade` (**Derived readonly**), PII fields | `string` / literal union | `str` / `Literal` | `String` / `enum` | `string` / typed `enum` |
| `RICH_TEXT` | `notes_rich` | `string` | `str` | `String` | `string` |
| `INTEGER` | `line_no` | `number` | `int` | `Integer` | `int32` |
| `LONG` | `cycle_count` | `number` | `int` | `Long` | `int64` |
| `DOUBLE` | `oee_pct`, `defect_rate_ppm`, `spindle_torque_nm`, `planned_duration_min` | `number` (branded) | `float` (`Annotated`) | `Double` | `float64` |
| `DECIMAL` | `unit_cost_cny`, `import_price_usd`, `estimated_cost` | `string` (branded) | `Decimal \| str` | `BigDecimal` | `json.Number` |
| `BOOLEAN` | `is_critical` | `boolean` | `bool` | `Boolean` | `bool` |
| `DATE` | `commissioned_date` | `string` | `str` | `LocalDate` | `string` |
| `TIMESTAMP` | `last_heartbeat_at` | `string` | `str` | `Instant` | `string` |
| `ARRAY` | `tags` | `unknown[]` | `List[Any]` | `List<Object>` | `[]any` |
| `STRUCT` | `spec_payload` | `Record<string, unknown>` | `Dict[str, Any]` | `Map<String, Object>` | `map[string]any` |
| `GEOPOINT` | `location_point` | `GeoPoint` | `GeoPoint` | `Map<String, Object>` | `map[string]any` |
| `GEOSHAPE` | `safety_zone` | `GeoShape` | `GeoShape` | `Map<String, Object>` | `map[string]any` |
| `MEDIA_REF` | `manual_doc` | `string` | `str` | `String` | `string` |
| `MEDIA_LIST` | `inspection_photos` | `string[]` | `List[str]` | `List<String>` | `[]string` |
| `TIME_SERIES` | `spindle_temp_ts` | `querySpindleTempTs()` | `.spindle_temp_ts` | `ref(pk).querySpindleTempTs()` | `Ref(pk).QuerySpindleTempTs()` |

## 3. All 17 Semantic ValueTypes (15 System + 2 Custom)

- **System ValueTypes (15)**: `sys.currency_cny` (`¥`, `CURRENCY`), `sys.currency_usd` (`$`, `CURRENCY`), `sys.percent_0_100` (`%`, `RATIO`), `sys.ppm` (`PPM`, `RATIO`, `LOWER_IS_BETTER`), `sys.duration_sec` (`s`, `TIME_DURATION`, `LOWER_IS_BETTER`), `sys.duration_min` (`min`, `TIME_DURATION`, `LOWER_IS_BETTER`), `sys.temperature_c` (`°C`, `TEMPERATURE`, `TARGET_BAND`), `sys.length_mm` (`mm`, `LENGTH`, `TARGET_BAND`), `sys.mass_kg` (`kg`, `MASS`), `sys.geo_lat` (`°`, `ANGLE`), `sys.geo_lon` (`°`, `ANGLE`), `sys.phone_cn` (PII), `sys.email` (PII), `sys.cn_id_card` (PII), `sys.url`.
- **Custom ValueTypes (2)**: `mfg.torque_nm` (`N·m`, `TORQUE`, `TARGET_BAND`), `mfg.work_order_severity` (`LOWER_IS_BETTER`, controlled enum `LOW` / `MEDIUM` / `HIGH` / `CRITICAL`).

## 4. 27 Backend Filter Operators by PropertyType

All 4 language runtimes support the complete 27-operator backend `FilterOperatorEnum` (plus boolean `AND` / `OR` / `NOT`):

| PropertyType Group | Supported Wire Operators |
| :--- | :--- |
| **`STRING` / `RICH_TEXT` / Enum** | `EQUALS`, `NOT_EQUALS`, `IN`, `NOT_IN`, `CONTAINS`, `LIKE`, `ILIKE`, `STARTS_WITH`, `ENDS_WITH`, `IS_NULL`, `IS_NOT_NULL`, `IS_EMPTY`, `IS_NOT_EMPTY` |
| **`INTEGER` / `LONG` / `DOUBLE` / `DECIMAL`** | `EQUALS`, `NOT_EQUALS`, `GREATER_THAN`, `GREATER_OR_EQUALS`, `LESS_THAN`, `LESS_OR_EQUALS`, `IN`, `NOT_IN`, `IS_NULL`, `IS_NOT_NULL` |
| **`BOOLEAN`** | `EQUALS`, `NOT_EQUALS`, `IN`, `NOT_IN`, `IS_NULL`, `IS_NOT_NULL` |
| **`DATE` / `TIMESTAMP`** | `EQUALS`, `NOT_EQUALS`, `GREATER_THAN`, `GREATER_OR_EQUALS`, `LESS_THAN`, `LESS_OR_EQUALS`, `IN`, `NOT_IN`, `IS_NULL`, `IS_NOT_NULL` |
| **`ARRAY` / `STRUCT`** | `CONTAINS`, `LIKE`, `IS_NULL`, `IS_NOT_NULL` |
| **`MEDIA_REF` / `MEDIA_LIST`** | *(Unsupported in `WHERE` — fetch metadata & signed URLs via Media Asset API)* |
| **`GEOPOINT`** | `GEO_WITHIN_DISTANCE`, `GEO_BBOX`, `IS_NULL`, `IS_NOT_NULL` |
| **`GEOSHAPE`** | `GEO_CONTAINS_POINT`, `GEO_INTERSECTS`, `GEO_BBOX`, `IS_NULL`, `IS_NOT_NULL` |
| **`TIME_SERIES` (6)** | `TS_AGG_COMPARE`, `TS_LATEST_EQ`, `TS_ANY_MATCH`, `TS_MATCH_COUNT`, `TS_HAS_DATA`, `TS_NO_DATA` |

## 5. Regenerate Typed SDKs (All 4 Languages)

Run from the repository root against [`./ontology-schema.json`](./ontology-schema.json):

```bash
# TypeScript HTTP SDK (Node.js services)
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang typescript --target http --agents-md --out ./sdk-scripts/ts-node-quickstart/src/generated

# TypeScript Bridge Types (React / Vue Custom Apps)
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang typescript --target bridge --out ./apps/react-starter/src/generated

# Python Pydantic v2 + Polars SDK
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang python --agents-md --out ./sdk-scripts/python-polars-quickstart/generated_sdk

# Java 17 Records SDK (Spring Boot 3)
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang java --java-target 17 --package com.loambase.examples.generated --agents-md --out ./sdk-scripts/java-spring-boot-quickstart/src/main/java

# Java 8 POJO SDK (Spring Boot 2.7 / --release 8)
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang java --java-target 8 --package com.loambase.examples.boot2.generated --agents-md --out ./sdk-scripts/java-spring-boot2-quickstart/src/main/java

# Go 1.22+ Zero-Dependency SDK
npx @loambase/osdk-cli generate --schema ./schema/ontology-schema.json --lang go --package ontology --agents-md --out ./sdk-scripts/go-quickstart/generated/ontology
```

- **Full Types & Operators Guide**: https://loambase.com/zh/docs/osdk/guides/types-and-valuetypes | https://loambase.com/en/docs/osdk/guides/types-and-valuetypes
- **OSDK CLI Cheat Sheet**: https://loambase.com/zh/docs/osdk/cli | https://loambase.com/en/docs/osdk/cli
