package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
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

	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", ontology.DefaultWorkspaceID)
	tokenURL := envOrDefault("LOAMBASE_TOKEN_URL", baseURL+"/api/v1/iam/oauth/token")
	clientID := envOrDefault("LOAMBASE_CLIENT_ID", "edge-webhook-worker")
	clientSecret := envOrDefault("LOAMBASE_CLIENT_SECRET", "demo-secret")
	runTag := envOrDefault("LOAMBASE_RUN_TAG", fmt.Sprintf("%d", time.Now().UnixNano()))

	sp, err := osdk.NewServicePrincipalTokenProvider(osdk.ServicePrincipalConfig{
		TokenURL:     tokenURL,
		ClientID:     clientID,
		ClientSecret: clientSecret,
		TenantID:     tenantID,
	})
	if err != nil {
		t.Fatalf("new service principal provider: %v", err)
	}

	spClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:       baseURL,
		TokenProvider: sp,
		WorkspaceID:   workspaceID,
		TenantID:      tenantID,
		Timeout:       30 * time.Second,
	})
	if err != nil {
		t.Fatalf("new ontology SP client: %v", err)
	}

	actionClient := spClient
	if pat := os.Getenv("LOAMBASE_TOKEN"); pat != "" {
		actionClient, err = ontology.NewOntologyClient(osdk.Config{
			BaseURL:     baseURL,
			Token:       pat,
			WorkspaceID: workspaceID,
			TenantID:    tenantID,
			Timeout:     30 * time.Second,
		})
		if err != nil {
			t.Fatalf("new ontology PAT action client: %v", err)
		}
	}

	// Restore EQ-001 notes_rich after dispatch_maintenance side effect so baseline stays clean across runs
	defer func() {
		restoreCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		_, _ = actionClient.TckEquipment().Ref("EQ-001").Update(
			restoreCtx,
			ontology.NewTckEquipmentPatch().
				SetStatus(ontology.TckEquipmentStatusRunning).
				SetNotesRich("<p>主轴高精度校准完成</p>"),
		)
	}()

	eventID := "evt-2026-" + runTag
	worker := NewWebhookWorker(spClient, actionClient)
	body, _ := json.Marshal(AutomationWebhookEvent{
		EventID:    eventID,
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
	if resp.EventID != eventID || resp.EquipID != "EQ-001" || resp.StatusLabel != "运行中" || resp.SeriesPoints != 3 || resp.PeakTempC < 50 || resp.RiskScore < 0.7 || resp.RiskLevel != "HIGH" || !resp.ActionTaken || resp.ActionRunID == "" || !isActionSuccessStatus(resp.ActionStatus) {
		t.Fatalf("unexpected worker response: %+v", resp)
	}
}
