# Java 8 & Spring Boot 2.7 Quickstart (`sdk-scripts/java-spring-boot2-quickstart`)

> Enterprise JDK 8 (`--release 8`) + Spring Boot 2.7 ERP/MES bridge using CLI-generated immutable POJOs & Builders for full read/write, Batch Write, ActionPlan 2PC & Media parity.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | JDK 8 (`--release 8`) · Spring Boot 2.7 AutoConfig · OAuth2 SP · 16 PropertyTypes & 17 ValueTypes · Direct CRUD & TckEquipmentPatch · Governed Batch Write · Link/Unlink · Aggregate & Metric · Time-Series · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · CLS & 403 |
| **SDK Package** | `com.loambase.osdk:loambase-osdk-spring-boot2-starter:0.2.0` (JDK 8+) |
| **CLI Generated Dir** | `src/main/java/com/loambase/examples/boot2/generated/` (`--lang java --java-target 8`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/java · https://loambase.com/zh/docs/osdk/guides/security-and-errors |

## Quick Run

```bash
mvn -B test-compile
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang java --java-target 8 --package com.loambase.examples.boot2.generated --agents-md --out ./src/main/java
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token mvn -B test
```

## File Index & Schema Contract

- [`src/main/java/com/loambase/examples/boot2/generated/`](./src/main/java/com/loambase/examples/boot2/generated/OntologyClient.java) — CLI-generated JDK 8 POJOs, `TckEquipmentCreateInput`/`Patch`, Builders, enums, repositories & `ValueTypes.ALL`
- [`src/main/java/com/loambase/examples/boot2/ErpOntologyBridgeService.java`](./src/main/java/com/loambase/examples/boot2/ErpOntologyBridgeService.java) — Spring Boot 2.7 service covering query, CRUD/batch write, Link/Unlink, ActionPlan 2PC & DMN/RBAC/Media
- [`src/test/java/com/loambase/examples/boot2/Boot2QuickstartIntegrationTest.java`](./src/test/java/com/loambase/examples/boot2/Boot2QuickstartIntegrationTest.java) — Full 16-type, 17-ValueType, CRUD/batch write, ActionPlan 2PC, Media upload/unbind & 3-PII CLS test
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
