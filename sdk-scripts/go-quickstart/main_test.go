package main

import (
	"context"
	"math"
	"testing"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
)

func TestGoQuickstartAgainstServer(t *testing.T) {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "")
	if baseURL == "" {
		t.Skip("LOAMBASE_BASE_URL not set; skipping live/TCK integration test")
	}

	adminToken := envOrDefault("LOAMBASE_TOKEN", "tck-admin-token")
	memberToken := envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token")
	tenantBToken := envOrDefault("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	report, err := runQuickstart(ctx, baseURL, adminToken, memberToken, workspaceID, tenantID)
	if err != nil {
		t.Fatalf("runQuickstart failed: %v", err)
	}
	if report.MatchedTotal != 1 {
		t.Fatalf("expected MatchedTotal=1, got %d", report.MatchedTotal)
	}
	if report.SampleEquipID != "EQ-001" {
		t.Fatalf("expected SampleEquipID=EQ-001, got %q", report.SampleEquipID)
	}
	if report.SampleDecimal != "1250000.75" {
		t.Fatalf("expected SampleDecimal=1250000.75, got %q", report.SampleDecimal)
	}
	if report.AggregateGroups != 2 {
		t.Fatalf("expected AggregateGroups=2, got %d", report.AggregateGroups)
	}
	if math.Abs(report.AvgOeePct-74.85) > 0.01 {
		t.Fatalf("expected AvgOeePct=74.85, got %v", report.AvgOeePct)
	}
	if report.ActionStatus != "SUCCESS" {
		t.Fatalf("expected ActionStatus=SUCCESS, got %q", report.ActionStatus)
	}
	if report.OwnerPhoneMask != "MASK" || report.MaskedPhone == "" || report.MaskedPhone == "13800138001" {
		t.Fatalf("unexpected CLS masking result: mask=%q safe=%q", report.OwnerPhoneMask, report.MaskedPhone)
	}

	// Verify 403 cross-tenant error parsing
	tenantBClient, err := osdk.NewClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       tenantBToken,
		WorkspaceID: workspaceID,
		TenantID:    "tenant-2",
	})
	if err != nil {
		t.Fatalf("new tenant-b client: %v", err)
	}
	_, err = osdk.NewObjectSet[Equipment](tenantBClient, "tck_equipment").Limit(5).FetchPage(ctx)
	if !osdk.IsForbidden(err) {
		t.Fatalf("expected 403 Forbidden for tenant-b token, got: %v", err)
	}
}
