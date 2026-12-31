package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
)

type Equipment struct {
	EquipID     string      `json:"equip_id,omitempty"`
	EquipName   string      `json:"equip_name,omitempty"`
	Status      string      `json:"status,omitempty"`
	OeePct      float64     `json:"oee_pct,omitempty"`
	UnitCostCny json.Number `json:"unit_cost_cny,omitempty"`
	OwnerPhone  string      `json:"owner_phone,omitempty"`
}

type QuickstartReport struct {
	MatchedTotal    int64   `json:"matchedTotal"`
	SampleEquipID   string  `json:"sampleEquipId"`
	SampleDecimal   string  `json:"sampleDecimal"`
	AggregateGroups int     `json:"aggregateGroups"`
	AvgOeePct       float64 `json:"avgOeePct"`
	ActionStatus    string  `json:"actionStatus"`
	MaskedPhone     string  `json:"maskedPhone"`
	OwnerPhoneMask  string  `json:"ownerPhoneMask"`
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func runQuickstart(ctx context.Context, baseURL, adminToken, memberToken, workspaceID, tenantID string) (*QuickstartReport, error) {
	client, err := osdk.NewClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       adminToken,
		WorkspaceID: workspaceID,
		TenantID:    tenantID,
		Timeout:     30 * time.Second,
	})
	if err != nil {
		return nil, err
	}

	// 1. Filtered & sorted typed ObjectSet query
	page, err := osdk.NewObjectSet[Equipment](client, "tck_equipment").
		Where(osdk.And(
			osdk.Eq("status", "RUNNING"),
			osdk.Gte("oee_pct", 80),
		)).
		OrderBy("oee_pct", "DESC").
		Limit(20).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("query equipment: %w", err)
	}
	if len(page.Records) == 0 {
		return nil, fmt.Errorf("expected at least 1 matching equipment")
	}

	// 2. Grouped aggregation
	agg, err := osdk.NewObjectSet[map[string]any](client, "tck_equipment").
		Aggregate(ctx, []string{"status"}, []osdk.AggregateSpec{
			{PropertyAPIName: "unit_cost_cny", Operator: "SUM", Alias: "total_asset_value"},
		})
	if err != nil {
		return nil, fmt.Errorf("aggregate equipment: %w", err)
	}

	// 3. Derived metric evaluation
	metricRes, err := client.Metrics().EvaluateDerived(ctx, "tck_equipment", "avg_oee_pct", nil)
	if err != nil {
		return nil, fmt.Errorf("evaluate avg_oee_pct: %w", err)
	}
	var avgOee float64
	switch v := metricRes.Value.(type) {
	case json.Number:
		avgOee, _ = v.Float64()
	case float64:
		avgOee = v
	}

	// 4. Governed Action lifecycle: validate -> dryRun -> execute
	req := osdk.ActionRequest{
		PrimaryKeyValue: "EQ-002",
		Input: map[string]any{
			"priority": "HIGH",
			"reason":   "Go quickstart preventive check",
		},
		IdempotencyKey: "go-quickstart-001",
	}
	if _, err := client.Actions().Validate(ctx, "tck_equipment", "dispatch_maintenance", req); err != nil {
		return nil, fmt.Errorf("validate action: %w", err)
	}
	if _, err := client.Actions().DryRun(ctx, "tck_equipment", "dispatch_maintenance", req); err != nil {
		return nil, fmt.Errorf("dry-run action: %w", err)
	}
	execRes, err := client.Actions().Execute(ctx, "tck_equipment", "dispatch_maintenance", req)
	if err != nil {
		return nil, fmt.Errorf("execute action: %w", err)
	}

	// 5. CLS masking verification with WS_MEMBER token
	memberClient, err := osdk.NewClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       memberToken,
		WorkspaceID: workspaceID,
		TenantID:    tenantID,
		Timeout:     30 * time.Second,
	})
	if err != nil {
		return nil, err
	}
	maskedPage, err := osdk.NewObjectSet[map[string]any](memberClient, "tck_equipment").
		Limit(5).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("member CLS query: %w", err)
	}
	safePhone := ""
	if len(maskedPage.Records) > 0 {
		safePhone = osdk.FormatMaskedValue(maskedPage.Records[0], "owner_phone", maskedPage.MaskedProperties)
	}

	return &QuickstartReport{
		MatchedTotal:    page.Total,
		SampleEquipID:   page.Records[0].EquipID,
		SampleDecimal:   page.Records[0].UnitCostCny.String(),
		AggregateGroups: len(agg.Records),
		AvgOeePct:       avgOee,
		ActionStatus:    execRes.Status,
		MaskedPhone:     safePhone,
		OwnerPhoneMask:  maskedPage.MaskedProperties["owner_phone"],
	}, nil
}

func main() {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
	adminToken := envOrDefault("LOAMBASE_TOKEN", "tck-admin-token")
	memberToken := envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", "ws_tck_standard")
	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")

	report, err := runQuickstart(context.Background(), baseURL, adminToken, memberToken, workspaceID, tenantID)
	if err != nil {
		log.Fatalf("go-quickstart failed: %v", err)
	}
	out, _ := json.Marshal(report)
	fmt.Println(string(out))
}
