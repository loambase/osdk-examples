package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
	ontology "github.com/loambase/osdk-examples/go-webhook-worker/generated/ontology"
)

func TestWebhookWorkerEndToEndWithServicePrincipal(t *testing.T) {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "")
	if baseURL == "" {
		t.Skip("LOAMBASE_BASE_URL not set; skipping integration test")
	}

	if len(ontology.ValueTypeMetaByName) != 17 {
		t.Fatalf("expected 17 generated ValueTypes, got %d", len(ontology.ValueTypeMetaByName))
	}

	sp, err := osdk.NewServicePrincipalTokenProvider(osdk.ServicePrincipalConfig{
		TokenURL:     baseURL + "/oauth/token",
		ClientID:     "edge-webhook-worker",
		ClientSecret: "demo-secret",
		TenantID:     envOrDefault("LOAMBASE_TENANT_ID", "tenant-1"),
	})
	if err != nil {
		t.Fatalf("new service principal provider: %v", err)
	}

	client, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:       baseURL,
		TokenProvider: sp,
		WorkspaceID:   envOrDefault("LOAMBASE_WORKSPACE_ID", ontology.DefaultWorkspaceID),
		TenantID:      envOrDefault("LOAMBASE_TENANT_ID", "tenant-1"),
		Timeout:       30 * time.Second,
	})
	if err != nil {
		t.Fatalf("new ontology client: %v", err)
	}

	worker := NewWebhookWorker(client)
	body, _ := json.Marshal(AutomationWebhookEvent{
		EventID:    "evt-2026-001",
		ObjectName: ontology.ObjectTckEquipment,
		PrimaryKey: "EQ-001",
		Trigger:    "spindle_temp_overheat",
		Threshold:  0.7,
	})
	req := httptest.NewRequest(http.MethodPost, "/webhooks/automation", bytes.NewReader(body))
	rec := httptest.NewRecorder()
	worker.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected HTTP 200, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp WorkerResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if resp.EventID != "evt-2026-001" || resp.EquipID != "EQ-001" || resp.StatusLabel != "运行中" || resp.SeriesPoints != 3 || resp.PeakTempC < 50 || resp.RiskScore < 0.7 || resp.RiskLevel != "HIGH" || !resp.ActionTaken || resp.ActionStatus != "SUCCESS" || resp.WorkOrderID == "" {
		t.Fatalf("unexpected worker response: %+v", resp)
	}
}
