# Go 1.22+ Zero-Dependency Quickstart (`sdk-scripts/go-quickstart`)

> Zero-dependency Go quickstart using CLI-generated `ontology` package: Direct CRUD, zero-value-safe Patch, Governed Batch Write, Link/Unlink, ActionPlan 2PC & DMN/RBAC/Media.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Zero-Dep Go 1.22+ · OAuth2 SP · 16 PropertyTypes & 17 ValueTypes · FilterExpr (27 ops) · Direct CRUD & TckEquipmentPatch · Governed Batch Write · Link/Unlink · Aggregate & Metric · Time-Series · Action & ActionPlan 2PC · DMN/RBAC/Media Upload · Hosted Function · CLS & 403 |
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

- [`generated/ontology/`](./generated/ontology/client.go) — CLI-generated `OntologyClient`, `TckEquipment`/`CreateInput`/`Patch`, `TckWorkOrder`, enums & `ValueTypeMetaByName`
- [`main.go`](./main.go) — End-to-end typed query, Direct CRUD, atomic & partial batch write, Link/Unlink, ActionPlan 2PC, DMN/RBAC/Media upload & CLS
- [`main_test.go`](./main_test.go) — Full 16-type, 17-ValueType, CRUD/batch write, write guards, ActionPlan 2PC, Media upload/unbind & 403/CLS test suite
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
