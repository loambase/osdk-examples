# Go Automation Webhook Worker (`sdk-scripts/go-webhook-worker`)

> Production-style Automation Webhook HTTP service using OAuth2 Service Principal and consolidated `TckEquipmentRef` handle (`Get`, `QuerySpindleTempTs`, `CalcEquipmentRiskScore`, `DispatchMaintenanceExecute`).

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | Automation Webhook HTTP Worker · OAuth2 Service Principal · Consolidated Ref Handle · Time-Series Peak Analysis · Functions on Objects · Idempotent Action |
| **SDK Package** | `github.com/loambase/loambase-osdk-go@v0.2.1` (Go 1.22+) |
| **CLI Generated Dir** | `generated/ontology/` (`--lang go --package ontology`) |
| **Auth / Env** | `LOAMBASE_BASE_URL`, `LOAMBASE_CLIENT_ID`, `LOAMBASE_CLIENT_SECRET`, `LISTEN_ADDR` |
| **Site Guide** | https://loambase.com/zh/docs/osdk/go · https://loambase.com/zh/docs/osdk/guides/security-and-errors |

## Quick Run

```bash
go vet ./...
npx @loambase/osdk-cli generate --schema ../../schema/ontology-schema.json --lang go --package ontology --out ./generated/ontology
LOAMBASE_BASE_URL=http://127.0.0.1:18080 go test -v ./...
```

## File Index & Schema Contract

- [`generated/ontology/`](./generated/ontology/client.go) — CLI-generated `OntologyClient`, `TckEquipmentRepository`, `TckEquipmentRef` & typed Action/Function wrappers
- [`main.go`](./main.go) — Webhook HTTP handler enriching equipment via `Ref` -> peak temp -> Object-scoped Risk Function -> idempotent Action
- [`main_test.go`](./main_test.go) — `httptest` end-to-end verification with Service Principal token exchange
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
