# Go 1.22+ Zero-Dependency Quickstart (`sdk-scripts/go-quickstart`)

> Zero-dependency Go quickstart using consolidated `TckEquipmentRepository` & `TckEquipmentRef`: `NewOntologyClientFromEnv`, `VerifySchema`, `TckEquipmentFields` + `OrderBySpec`, Functions on Objects, lazy `Iterate`, `SearchAround`, HMAC `NewFunctionHTTPHandler`, CRUD & ActionPlan 2PC.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Zero-Dep Go 1.22+ · OAuth2 SP & NewOntologyClientFromEnv · VerifySchema · 16 PropertyTypes & 17 ValueTypes · Typed Field Predicates & OrderBySpec (27 ops) · Consolidated Repository & Ref Functions on Objects · Lazy Iterate & SearchAround · Remote Function HMAC HTTP Handler · Direct CRUD & TckEquipmentPatch · Governed Batch Write · Link/Unlink · Aggregate & Metric · Time-Series · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · CLS & 403 |
| **SDK Package** | `github.com/loambase/loambase-osdk-go@v0.2.0` (Go 1.22+) |
| **CLI Generated Dir** | `generated/ontology/` (`--lang go --package ontology --agents-md`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`, `LOAMBASE_TENANT_ID` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/go · https://loambase.com/zh/docs/osdk/guides/query-and-traverse |

## Quick Run

```bash
go mod tidy
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang go --package ontology --agents-md --out ./generated/ontology
LOAMBASE_BASE_URL=http://127.0.0.1:18080 LOAMBASE_TOKEN=tck-admin-token go test -v ./... && go run .
```

## File Index & Schema Contract

- [`generated/ontology/`](./generated/ontology/client.go) — CLI-generated `OntologyClient`, `TckEquipmentRepository`, `TckEquipmentRef`, `TckEquipmentFields`, `CalcEquipmentRiskScoreParams` & `ValueTypeMetaByName`
- [`main.go`](./main.go) — End-to-end `NewOntologyClientFromEnv`, `TckEquipmentFields` + `OrderBySpec`, `Ref` Functions/TimeSeries, `Iterate`, `SearchAround`, `VerifySchema`, HMAC `NewFunctionHTTPHandler`, CRUD/batch write & CLS
- [`main_test.go`](./main_test.go) — Full 16-type, 17-ValueType, stream/searchAround/verifySchema/HMAC remote handler, CRUD/batch write, ActionPlan 2PC & 403/CLS test suite
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
