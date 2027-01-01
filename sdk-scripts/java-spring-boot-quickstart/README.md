# Java 17 & Spring Boot 3 Quickstart (`sdk-scripts/java-spring-boot-quickstart`)

> Spring Boot 3 Starter + pure Java client built on CLI-generated JDK 17 records: Direct CRUD, Sparse Patch, Batch Write, Link/Unlink, ActionPlan 2PC, DMN, RBAC & Media upload/unbind.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Spring Boot 3 AutoConfig · OAuth2 SP · 16 PropertyTypes & 17 ValueTypes · FilterExpr (27 ops) · Direct CRUD & TckEquipmentPatch · Governed Batch Write · Link/Unlink · Aggregate & Metric · Time-Series · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · Hosted Function · CLS & 403 |
| **SDK Package** | `com.loambase.osdk:loambase-osdk-spring-boot-starter:0.2.0` (JDK 17+) |
| **CLI Generated Dir** | `src/main/java/com/loambase/examples/generated/` (`--lang java --java-target 17`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/java · https://loambase.com/zh/docs/osdk/guides/actions-and-workflow |

## Quick Run

```bash
mvn -B test-compile
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang java --java-target 17 --package com.loambase.examples.generated --agents-md --out ./src/main/java
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token mvn -B test
```

## File Index & Schema Contract

- [`src/main/java/com/loambase/examples/generated/`](./src/main/java/com/loambase/examples/generated/OntologyClient.java) — CLI-generated JDK 17 records, `TckEquipmentCreateInput`/`Patch`, enums, repositories, action/function I/O & `ValueTypes.ALL`
- [`src/main/java/com/loambase/examples/EquipmentService.java`](./src/main/java/com/loambase/examples/EquipmentService.java) — Spring Boot 3 service (query, CRUD/batch write, Link/Unlink, aggregate, time-series, function, ActionPlan 2PC & DMN/RBAC/Media)
- [`src/main/java/com/loambase/examples/PlainJavaClientExample.java`](./src/main/java/com/loambase/examples/PlainJavaClientExample.java) — Standalone non-Spring Java client with CRUD/patch + 3-field PII CLS masking
- [`src/test/java/com/loambase/examples/QuickstartIntegrationTest.java`](./src/test/java/com/loambase/examples/QuickstartIntegrationTest.java) — End-to-end JUnit 5 integration test verifying CRUD, batch writes, write guards, ActionPlan 2PC, Media upload/unbind & 403/CLS
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
