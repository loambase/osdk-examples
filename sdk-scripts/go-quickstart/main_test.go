package main

import (
	"context"
	"math"
	"testing"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
	ontology "github.com/loambase/osdk-examples/go-quickstart/generated/ontology"
)

func TestGoQuickstartAgainstServer(t *testing.T) {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "")
	if baseURL == "" {
		t.Skip("LOAMBASE_BASE_URL not set; skipping live/TCK integration test")
	}

	adminToken := envOrDefault("LOAMBASE_TOKEN", "tck-admin-token")
	memberToken := envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token")
	tenantBToken := envOrDefault("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", ontology.DefaultWorkspaceID)
	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	report, err := runQuickstart(ctx, baseURL, adminToken, memberToken, workspaceID, tenantID)
	if err != nil {
		t.Fatalf("runQuickstart failed: %v", err)
	}
	if report.ValueTypeCount != 17 {
		t.Fatalf("expected ValueTypeCount=17, got %d", report.ValueTypeCount)
	}
	if report.MatchedTotal != 1 || report.ExtendedFilterCount != 1 {
		t.Fatalf("expected MatchedTotal=1 and ExtendedFilterCount=1, got %+v", report)
	}
	if report.SampleEquipID != "EQ-001" || report.SampleStatusLabel != "运行中" || report.InspectionPhotoCnt != 2 {
		t.Fatalf("unexpected sample equipment assertions: %+v", report)
	}
	if report.SampleDecimal != "1250000.75" || report.SampleImportUsd != "173611.21" {
		t.Fatalf("expected exact decimals, got %q %q", report.SampleDecimal, report.SampleImportUsd)
	}
	if report.AggregateGroups != 2 {
		t.Fatalf("expected AggregateGroups=2, got %d", report.AggregateGroups)
	}
	if math.Abs(report.AvgOeePct-74.85) > 0.01 {
		t.Fatalf("expected AvgOeePct=74.85, got %v", report.AvgOeePct)
	}
	if !report.SpAuthOK || report.LinkedOrders < 1 || report.FirstWorkOrder != "WO-1001" || report.FirstWorkOrderSev != "高" || report.TimeSeriesPts != 3 || report.FunctionStatus != "SUCCEEDED" || report.RiskLevel != "HIGH" {
		t.Fatalf("missing extended scenario assertions: %+v", report)
	}
	if report.StreamedCount != 2 || report.SearchAroundWoID != "WO-1001" || !report.SchemaCompatible || !report.RemoteFunctionOK || !report.RemoteBadSig401 {
		t.Fatalf("unexpected DX stream/searchAround/verifySchema/remoteFunction assertions: %+v", report)
	}
	if report.CrudPreservedName != "Go 写回测试设备 W1" || report.AtomicBatchOK != 2 || report.PartialBatchOK != 1 || report.PartialBatchFailed != 1 {
		t.Fatalf("unexpected CRUD/batch assertions: %+v", report)
	}
	if !report.ReadOnlyBlocked400 || !report.MemberWrite403 {
		t.Fatalf("expected write guards 400/403 to hold, got ro400=%v member403=%v", report.ReadOnlyBlocked400, report.MemberWrite403)
	}
	if report.ActionStatus != "SUCCESS" || report.CommittedStatus != "COMMITTED" || report.RollbackStatus != "ROLLED_BACK" || !report.ConflictCaught {
		t.Fatalf("unexpected 2PC/conflict result: %+v", report)
	}
	if report.BatchActionStatus != "SUCCESS" || report.PlanCommitStatus != "COMMITTED" || report.PlanRollbackStatus != "ROLLED_BACK" {
		t.Fatalf("unexpected multi-instance action / action-plan result: %+v", report)
	}
	if report.DmnVerdict != "BLOCK" || !report.CanWriteEquipment || report.UploadedAssetID == "" {
		t.Fatalf("unexpected Tier 2 governance/media assertions: %+v", report)
	}
	if report.OwnerPhoneMask != "MASK" || report.OwnerEmailMask != "MASK" || report.OperatorIDCardMask != "REDACT" {
		t.Fatalf("expected 3 PII CLS masks, got phone=%q email=%q id=%q", report.OwnerPhoneMask, report.OwnerEmailMask, report.OperatorIDCardMask)
	}
	if report.MaskedPhone == "" || report.MaskedPhone == "13800138001" || report.MaskedEmail == "lead.a1@example.com" || report.MaskedIDCard == "420106199001011234" {
		t.Fatalf("unexpected CLS masked values: %q %q %q", report.MaskedPhone, report.MaskedEmail, report.MaskedIDCard)
	}

	// Verify 403 cross-tenant error parsing
	tenantBClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       tenantBToken,
		WorkspaceID: workspaceID,
		TenantID:    "tenant-2",
	})
	if err != nil {
		t.Fatalf("new tenant-b client: %v", err)
	}
	_, err = tenantBClient.TckEquipment().Limit(5).FetchPage(ctx)
	if !osdk.IsForbidden(err) {
		t.Fatalf("expected 403 Forbidden for tenant-b token, got: %v", err)
	}
}
