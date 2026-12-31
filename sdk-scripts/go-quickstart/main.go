package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
	ontology "github.com/loambase/osdk-examples/go-quickstart/generated/ontology"
)

type QuickstartReport struct {
	SpAuthOK            bool    `json:"spAuthOk"`
	ValueTypeCount      int     `json:"valueTypeCount"`
	MatchedTotal        int64   `json:"matchedTotal"`
	ExtendedFilterCount int64   `json:"extendedFilterCount"`
	SampleEquipID       string  `json:"sampleEquipId"`
	SampleStatusLabel   string  `json:"sampleStatusLabel"`
	SampleDecimal       string  `json:"sampleDecimal"`
	SampleImportUsd     string  `json:"sampleImportUsd"`
	InspectionPhotoCnt  int     `json:"inspectionPhotoCount"`
	LinkedOrders        int     `json:"linkedOrders"`
	FirstWorkOrder      string  `json:"firstWorkOrder"`
	FirstWorkOrderSev   string  `json:"firstWorkOrderSeverity"`
	AggregateGroups     int     `json:"aggregateGroups"`
	AvgOeePct           float64 `json:"avgOeePct"`
	TimeSeriesPts       int     `json:"timeSeriesPts"`
	FunctionStatus      string  `json:"functionStatus"`
	RiskLevel           string  `json:"riskLevel"`
	ActionStatus        string  `json:"actionStatus"`
	WorkOrderID         string  `json:"workOrderId"`
	CommittedStatus     string  `json:"committedStatus"`
	RollbackStatus      string  `json:"rollbackStatus"`
	ConflictCaught      bool    `json:"conflictCaught"`
	MaskedPhone         string  `json:"maskedPhone"`
	MaskedEmail         string  `json:"maskedEmail"`
	MaskedIDCard        string  `json:"maskedIdCard"`
	OwnerPhoneMask      string  `json:"ownerPhoneMask"`
	OwnerEmailMask      string  `json:"ownerEmailMask"`
	OperatorIDCardMask  string  `json:"operatorIdCardMask"`
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func validateAll16Types(eq ontology.TckEquipment) error {
	if eq.EquipID != "EQ-001" || eq.EquipName != "五轴龙门加工中心 A1" {
		return fmt.Errorf("unexpected STRING/PK: %q %q", eq.EquipID, eq.EquipName)
	}
	if eq.Status != ontology.TckEquipmentStatusRunning || eq.Status.DisplayName() != "运行中" {
		return fmt.Errorf("unexpected Enum status: %q (%q)", eq.Status, eq.Status.DisplayName())
	}
	if eq.HealthGrade != "A" || !strings.Contains(eq.NotesRich, "主轴高精度校准完成") {
		return fmt.Errorf("unexpected Derived/RICH_TEXT: %q %q", eq.HealthGrade, eq.NotesRich)
	}
	if eq.LineNo != 1 || eq.CycleCount != 900719925474001 {
		return fmt.Errorf("unexpected INTEGER/LONG: %d %d", eq.LineNo, eq.CycleCount)
	}
	if eq.OeePct != 88.5 || eq.DefectRatePpm != 120.5 || eq.CycleTimeSec != 42.5 ||
		eq.SpindleLengthMm != 1250.0 || eq.MachineMassKg != 8450.5 ||
		eq.InstallLat != 30.5928 || eq.InstallLon != 114.3055 || eq.SpindleTorqueNm != 385.2 {
		return fmt.Errorf("unexpected DOUBLE/ValueType fields on EQ-001: %+v", eq)
	}
	if eq.UnitCostCny.String() != "1250000.75" || eq.ImportPriceUsd.String() != "173611.21" {
		return fmt.Errorf("unexpected DECIMAL fields: %q %q", eq.UnitCostCny, eq.ImportPriceUsd)
	}
	if !eq.IsCritical || eq.CommissionedDate != "2024-03-15" || eq.LastHeartbeatAt != "2026-12-30T08:30:00Z" {
		return fmt.Errorf("unexpected BOOLEAN/DATE/TIMESTAMP: %v %q %q", eq.IsCritical, eq.CommissionedDate, eq.LastHeartbeatAt)
	}
	if len(eq.Tags) != 2 || eq.SpecPayload["vendor"] != "Shenyang-CNC" {
		return fmt.Errorf("unexpected ARRAY/STRUCT: %v %v", eq.Tags, eq.SpecPayload)
	}
	if eq.LocationPoint["type"] != "Point" || eq.SafetyZone["type"] != "Polygon" {
		return fmt.Errorf("unexpected GEOPOINT/GEOSHAPE: %v %v", eq.LocationPoint, eq.SafetyZone)
	}
	if eq.ManualDoc != "media_doc_001" || len(eq.InspectionPhotos) != 2 || eq.InspectionPhotos[0] != "media_img_001" {
		return fmt.Errorf("unexpected MEDIA_REF/MEDIA_LIST: %q %v", eq.ManualDoc, eq.InspectionPhotos)
	}
	if eq.OwnerPhone != "13800138001" || eq.OwnerEmail != "lead.a1@example.com" ||
		eq.OperatorIDCard != "420106199001011234" || eq.TwinPortalURL != "https://twin.example.com/equip/EQ-001" {
		return fmt.Errorf("unexpected PII/URL fields: %q %q %q %q", eq.OwnerPhone, eq.OwnerEmail, eq.OperatorIDCard, eq.TwinPortalURL)
	}
	return nil
}

func runQuickstart(ctx context.Context, baseURL, adminToken, memberToken, workspaceID, tenantID string) (*QuickstartReport, error) {
	// #region go-init-query
	// 0. Service Principal OAuth2 client_credentials provider + CLI-generated OntologyClient
	spProvider, err := osdk.NewServicePrincipalTokenProvider(osdk.ServicePrincipalConfig{
		TokenURL:     baseURL + "/oauth/token",
		ClientID:     "go-quickstart-service",
		ClientSecret: "demo-secret",
		TenantID:     tenantID,
	})
	if err != nil {
		return nil, fmt.Errorf("init service principal provider: %w", err)
	}
	spClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:       baseURL,
		TokenProvider: spProvider,
		WorkspaceID:   workspaceID,
		TenantID:      tenantID,
		Timeout:       30 * time.Second,
	})
	if err != nil {
		return nil, err
	}
	if _, err := spClient.Raw().ListValueTypes(ctx); err != nil {
		return nil, fmt.Errorf("service principal auth check: %w", err)
	}

	// Assert ALL 17 generated semantic ValueTypes (15 system + 2 custom)
	if len(ontology.ValueTypeMetaByName) != 17 {
		return nil, fmt.Errorf("expected 17 generated ValueTypes, got %d", len(ontology.ValueTypeMetaByName))
	}
	if torqueMeta := ontology.ValueTypeMetaByName[ontology.ValueTypeMfgTorqueNm]; torqueMeta.Unit != "N·m" || torqueMeta.Dimension != "TORQUE" {
		return nil, fmt.Errorf("unexpected mfg.torque_nm metadata: %+v", torqueMeta)
	}

	c, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       adminToken,
		WorkspaceID: workspaceID,
		TenantID:    tenantID,
		Timeout:     30 * time.Second,
	})
	if err != nil {
		return nil, err
	}

	// 1. Filtered & sorted query via CLI-generated c.TckEquipment() + all 16 PropertyTypes validation
	page, err := c.TckEquipment().
		Where(osdk.And(
			osdk.Eq(ontology.TckEquipmentFieldStatus, ontology.TckEquipmentStatusRunning),
			osdk.Gte(ontology.TckEquipmentFieldOeePct, 80),
		)).
		OrderBy(ontology.TckEquipmentFieldOeePct, "DESC").
		Limit(20).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("query equipment: %w", err)
	}
	if len(page.Records) == 0 {
		return nil, fmt.Errorf("expected at least 1 matching equipment")
	}
	eq := page.Records[0]
	if err := validateAll16Types(eq); err != nil {
		return nil, err
	}

	// Extended FilterExpr operators: ILike, GeoBbox, TsAggCompare
	extPage, err := c.TckEquipment().
		Where(osdk.And(
			osdk.ILike(ontology.TckEquipmentFieldEquipName, "%龙门%"),
			osdk.GeoBbox(ontology.TckEquipmentFieldLocationPoint, 114.30, 30.59, 114.31, 30.595),
			osdk.TsAggCompare(ontology.TckEquipmentFieldSpindleTempTs, "MAX", "GTE", 50.0, nil),
		)).
		Limit(10).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("extended filter query: %w", err)
	}
	// #endregion go-init-query

	// #region go-traverse-agg
	// 2. Strongly-typed Link traversal (1:N equipment -> TckWorkOrder)
	linked, err := c.TraverseTckEquipmentEquipmentWorkOrders(ctx, eq.EquipID)
	if err != nil {
		return nil, fmt.Errorf("traverse equipment_work_orders: %w", err)
	}
	firstWO := ""
	firstWOSev := ""
	if len(linked.Records) > 0 {
		wo := linked.Records[0]
		firstWO = wo.WoID
		firstWOSev = wo.Severity.DisplayName()
		if wo.Severity != ontology.TckWorkOrderSeverityHigh || wo.PlannedDurationMin != 90.0 || wo.AssigneeEmail != "maint.eng@example.com" {
			return nil, fmt.Errorf("unexpected linked TckWorkOrder: %+v", wo)
		}
	}

	// 3. Strongly-typed Grouped aggregation & Derived metric evaluation
	agg, err := osdk.Aggregate[struct {
		Status          string      `json:"status,omitempty"`
		TotalAssetValue json.Number `json:"total_asset_value,omitempty"`
		EquipCount      int64       `json:"equip_count,omitempty"`
	}](ctx, c.TckEquipment(), []string{ontology.TckEquipmentFieldStatus}, []osdk.AggregateSpec{
		{PropertyAPIName: ontology.TckEquipmentFieldUnitCostCny, Operator: "SUM", Alias: "total_asset_value"},
	})
	if err != nil {
		return nil, fmt.Errorf("aggregate equipment: %w", err)
	}

	metricRes, err := c.TckEquipmentMetrics().AvgOeePct(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("evaluate avg_oee_pct: %w", err)
	}
	avgOee, _ := metricRes.Float64()
	// #endregion go-traverse-agg

	// #region go-timeseries-function
	// 4. Time-Series Property query & Strongly-typed Hosted Function execution
	tsRes, err := c.QueryTckEquipmentSpindleTempTs(ctx, osdk.TimeSeriesQueryRequest{
		PrimaryKeys: []string{"EQ-001"},
		MaxPoints:   500,
	})
	if err != nil {
		return nil, fmt.Errorf("query timeseries: %w", err)
	}
	tsPts := 0
	if len(tsRes.Series) > 0 {
		tsPts = len(tsRes.Series[0].Points)
	}

	fnRes, err := c.Functions().CalcEquipmentRiskScoreTyped(ctx, ontology.CalcEquipmentRiskScoreInput{
		EquipID:     "EQ-001",
		WindowHours: 24,
	})
	if err != nil {
		return nil, fmt.Errorf("execute function: %w", err)
	}
	// #endregion go-timeseries-function

	// #region go-action-2pc
	// 5. Governed Action full 2PC lifecycle via CLI-generated TckEquipmentActions() + Decimal BudgetLimitCny
	dispatchInput := ontology.TckEquipmentDispatchMaintenanceInput{
		Priority:       "HIGH",
		Reason:         "Go quickstart typed preventive check",
		BudgetLimitCny: json.Number("5000.00"),
	}
	if _, err := c.TckEquipmentActions().DispatchMaintenanceValidate(ctx, "EQ-002", dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001")); err != nil {
		return nil, fmt.Errorf("validate action: %w", err)
	}
	if _, err := c.TckEquipmentActions().DispatchMaintenanceDryRun(ctx, "EQ-002", dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001")); err != nil {
		return nil, fmt.Errorf("dry-run action: %w", err)
	}
	execRes, err := c.TckEquipmentActions().DispatchMaintenanceExecute(ctx, "EQ-002", dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001"))
	if err != nil {
		return nil, fmt.Errorf("execute action: %w", err)
	}
	dispatchOut, _ := osdk.DecodeActionResult[struct {
		Dispatched  bool   `json:"dispatched"`
		WorkOrderID string `json:"workOrderId"`
	}](execRes)

	stagedCommit, err := c.TckEquipmentActions().DispatchMaintenanceStage(
		ctx,
		"EQ-002",
		ontology.TckEquipmentDispatchMaintenanceInput{Priority: "MEDIUM", Reason: "Go 2PC commit", BudgetLimitCny: json.Number("5000.00")},
		osdk.WithIdempotencyKey("go-quickstart-2pc-commit"),
	)
	if err != nil {
		return nil, fmt.Errorf("stage action for commit: %w", err)
	}
	committedRes, err := c.Raw().Actions().Commit(ctx, stagedCommit.ActionRunID)
	if err != nil {
		return nil, fmt.Errorf("commit action: %w", err)
	}

	stagedRollback, err := c.TckEquipmentActions().DispatchMaintenanceStage(
		ctx,
		"EQ-002",
		ontology.TckEquipmentDispatchMaintenanceInput{Priority: "LOW", Reason: "Go 2PC rollback", BudgetLimitCny: json.Number("2500.00")},
		osdk.WithIdempotencyKey("go-quickstart-2pc-rollback"),
	)
	if err != nil {
		return nil, fmt.Errorf("stage action for rollback: %w", err)
	}
	rollbackRes, err := c.Raw().Actions().Rollback(ctx, stagedRollback.ActionRunID)
	if err != nil {
		return nil, fmt.Errorf("rollback action: %w", err)
	}

	_, conflictErr := c.Raw().Actions().Execute(ctx, ontology.ObjectTckEquipment, "dispatch_maintenance", osdk.ActionRequest{
		PrimaryKeyValue: "EQ-002",
		Input:           map[string]any{"forceConflict": true},
		IdempotencyKey:  "go-quickstart-conflict",
	})
	conflictCaught := osdk.IsConflict(conflictErr)
	// #endregion go-action-2pc

	// #region go-security-cls
	// 6. 3-PII CLS masking verification on generated TckEquipment via FormatMaskedField
	memberClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       memberToken,
		WorkspaceID: workspaceID,
		TenantID:    tenantID,
		Timeout:     30 * time.Second,
	})
	if err != nil {
		return nil, err
	}
	maskedPage, err := memberClient.TckEquipment().Limit(5).FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("member CLS query: %w", err)
	}
	safePhone, safeEmail, safeIDCard := "", "", ""
	if len(maskedPage.Records) > 0 {
		m := maskedPage.Records[0]
		safePhone = osdk.FormatMaskedField(m.OwnerPhone, ontology.TckEquipmentFieldOwnerPhone, maskedPage.MaskedProperties)
		safeEmail = osdk.FormatMaskedField(m.OwnerEmail, ontology.TckEquipmentFieldOwnerEmail, maskedPage.MaskedProperties)
		safeIDCard = osdk.FormatMaskedField(m.OperatorIDCard, ontology.TckEquipmentFieldOperatorIDCard, maskedPage.MaskedProperties)
	}
	// #endregion go-security-cls

	return &QuickstartReport{
		SpAuthOK:            true,
		ValueTypeCount:      len(ontology.ValueTypeMetaByName),
		MatchedTotal:        page.Total,
		ExtendedFilterCount: extPage.Total,
		SampleEquipID:       eq.EquipID,
		SampleStatusLabel:   eq.Status.DisplayName(),
		SampleDecimal:       eq.UnitCostCny.String(),
		SampleImportUsd:     eq.ImportPriceUsd.String(),
		InspectionPhotoCnt:  len(eq.InspectionPhotos),
		LinkedOrders:        len(linked.Records),
		FirstWorkOrder:      firstWO,
		FirstWorkOrderSev:   firstWOSev,
		AggregateGroups:     len(agg.Records),
		AvgOeePct:           avgOee,
		TimeSeriesPts:       tsPts,
		FunctionStatus:      fnRes.Status,
		RiskLevel:           fnRes.Output.Level,
		ActionStatus:        execRes.Status,
		WorkOrderID:         dispatchOut.WorkOrderID,
		CommittedStatus:     committedRes.Status,
		RollbackStatus:      rollbackRes.Status,
		ConflictCaught:      conflictCaught,
		MaskedPhone:         safePhone,
		MaskedEmail:         safeEmail,
		MaskedIDCard:        safeIDCard,
		OwnerPhoneMask:      maskedPage.MaskedProperties[ontology.TckEquipmentFieldOwnerPhone],
		OwnerEmailMask:      maskedPage.MaskedProperties[ontology.TckEquipmentFieldOwnerEmail],
		OperatorIDCardMask:  maskedPage.MaskedProperties[ontology.TckEquipmentFieldOperatorIDCard],
	}, nil
}

func main() {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
	adminToken := envOrDefault("LOAMBASE_TOKEN", "tck-admin-token")
	memberToken := envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", ontology.DefaultWorkspaceID)
	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")

	report, err := runQuickstart(context.Background(), baseURL, adminToken, memberToken, workspaceID, tenantID)
	if err != nil {
		log.Fatalf("go-quickstart failed: %v", err)
	}
	out, _ := json.Marshal(report)
	fmt.Println(string(out))
}
