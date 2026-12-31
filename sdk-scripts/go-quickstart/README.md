# Go 1.22+ Zero-Dependency Quickstart (`sdk-scripts/go-quickstart`)

> Zero-dependency Go quickstart using CLI-generated `ontology` package: all 16 PropertyTypes, 17 ValueTypes, extended filters, 2PC & 3-field CLS.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Zero-Dep Go 1.22+ · OAuth2 SP · 16 PropertyTypes & 17 ValueTypes · FilterExpr (27 ops) · 1:N Traverse · Aggregate & Metric · Time-Series · Action 2PC · Hosted Function · CLS & 403 |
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

- [`generated/ontology/`](./generated/ontology/client.go) — CLI-generated `OntologyClient`, `TckEquipment`, `TckWorkOrder`, enums & `ValueTypeMetaByName`
- [`main.go`](./main.go) — End-to-end typed query, traversal, aggregate, time-series, function, 2PC action & CLS program
- [`main_test.go`](./main_test.go) — Full 16-type, 17-ValueType, extended filter, 2PC & 403/CLS test suite
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
