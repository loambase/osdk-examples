package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/http/httptest"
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
	StreamedCount       int     `json:"streamedCount"`
	SearchAroundWoID    string  `json:"searchAroundWoId"`
	SchemaCompatible    bool    `json:"schemaCompatible"`
	RemoteFunctionOK    bool    `json:"remoteFunctionOk"`
	RemoteBadSig401     bool    `json:"remoteBadSig401"`
	CrudPreservedName   string  `json:"crudPreservedName"`
	AtomicBatchOK       int     `json:"atomicBatchOk"`
	PartialBatchOK      int     `json:"partialBatchOk"`
	PartialBatchFailed  int     `json:"partialBatchFailed"`
	ReadOnlyBlocked400  bool    `json:"readOnlyBlocked400"`
	MemberWrite403      bool    `json:"memberWrite403"`
	ActionStatus        string  `json:"actionStatus"`
	WorkOrderID         string  `json:"workOrderId"`
	CommittedStatus     string  `json:"committedStatus"`
	RollbackStatus      string  `json:"rollbackStatus"`
	ConflictCaught      bool    `json:"conflictCaught"`
	BatchActionStatus   string  `json:"batchActionStatus"`
	PlanCommitStatus    string  `json:"planCommitStatus"`
	PlanRollbackStatus  string  `json:"planRollbackStatus"`
	DmnVerdict          string  `json:"dmnVerdict"`
	CanWriteEquipment   bool    `json:"canWriteEquipment"`
	UploadedAssetID     string  `json:"uploadedAssetId"`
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

	c, err := ontology.NewOntologyClientFromEnv(func(cfg *osdk.Config) {
		cfg.BaseURL = baseURL
		cfg.Token = adminToken
		cfg.WorkspaceID = workspaceID
		cfg.TenantID = tenantID
		cfg.Timeout = 30 * time.Second
	})
	if err != nil {
		return nil, err
	}

	// 1. Strongly-typed TckEquipmentFields predicates + OrderBySpec via c.TckEquipment().Query()
	page, err := c.TckEquipment().Query().
		Where(
			ontology.TckEquipmentFields.Status.Eq(ontology.TckEquipmentStatusRunning),
			ontology.TckEquipmentFields.OeePct.Gte(80),
		).
		OrderBySpec(ontology.TckEquipmentFields.OeePct.Desc()).
		Limit(10).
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

	// Extended Typed Field predicates: ILike, GeoBbox, TsAggCompare
	extPage, err := c.TckEquipment().Query().
		Where(
			ontology.TckEquipmentFields.EquipName.ILike("%龙门%"),
			ontology.TckEquipmentFields.LocationPoint.GeoBbox(114.30, 30.59, 114.31, 30.595),
			ontology.TckEquipmentFields.SpindleTempTs.TsAggCompare("MAX", "GTE", 50.0, nil),
		).
		Limit(10).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("extended filter query: %w", err)
	}
	// #endregion go-init-query

	// #region go-traverse-agg
	// 2. Strongly-typed 1:N Link traversal via consolidated c.TckEquipment().Of(eq)
	linked, err := c.TckEquipment().Of(eq).EquipmentWorkOrders(ctx)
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

	// 3. Strongly-typed Grouped aggregation & Derived metric evaluation via consolidated repository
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

	metricRes, err := c.TckEquipment().Metrics().AvgOeePct(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("evaluate avg_oee_pct: %w", err)
	}
	avgOee, _ := metricRes.Float64()
	// #endregion go-traverse-agg

	// #region go-timeseries-function
	// 4. Consolidated TckEquipmentRef Time-Series query & Object-scoped Function execution
	eqRef := c.TckEquipment().Ref("EQ-001")
	tsRes, err := eqRef.QuerySpindleTempTs(ctx, osdk.TimeSeriesQueryRequest{
		MaxPoints: 500,
	})
	if err != nil {
		return nil, fmt.Errorf("query timeseries: %w", err)
	}
	tsPts := 0
	if len(tsRes.Series) > 0 {
		tsPts = len(tsRes.Series[0].Points)
	}

	fnRes, err := eqRef.CalcEquipmentRiskScore(ctx, ontology.CalcEquipmentRiskScoreParams{
		WindowHours: 24,
	})
	if err != nil {
		return nil, fmt.Errorf("execute object-scoped function: %w", err)
	}
	// #endregion go-timeseries-function

	// #region go-dx-repo-stream-remote
	// 4b. Lazy streaming pagination (Iterate), collection-level SearchAround, VerifySchema & Remote Function HMAC handler
	iter := c.TckEquipment().Query().Iterate(ctx, 1)
	streamedCount := 0
	for iter.Next() {
		_ = iter.Item()
		streamedCount++
	}
	if err := iter.Err(); err != nil {
		return nil, fmt.Errorf("iterate equipment: %w", err)
	}
	if streamedCount != 2 {
		return nil, fmt.Errorf("expected 2 streamed equipment records, got %d", streamedCount)
	}

	woSet, err := c.TckEquipment().SearchAroundEquipmentWorkOrders(
		ctx,
		ontology.TckEquipmentFields.Status.Eq(ontology.TckEquipmentStatusRunning),
	)
	if err != nil {
		return nil, fmt.Errorf("search-around work orders: %w", err)
	}
	highWoPage, err := woSet.
		Where(ontology.TckWorkOrderFields.Severity.Eq(ontology.TckWorkOrderSeverityHigh)).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("fetch search-around work orders: %w", err)
	}
	if len(highWoPage.Records) != 1 || highWoPage.Records[0].WoID != "WO-1001" {
		return nil, fmt.Errorf("expected WO-1001 from search-around, got %+v", highWoPage.Records)
	}
	searchAroundWoID := highWoPage.Records[0].WoID

	sv, err := c.VerifySchema(ctx)
	if err != nil {
		return nil, fmt.Errorf("verify schema: %w", err)
	}
	if !sv.Compatible {
		return nil, fmt.Errorf("schema drift detected: expected=%s live=%s", sv.ExpectedFingerprint, sv.LiveFingerprint)
	}

	const remoteSecret = "go-demo-hmac-secret"
	remoteHandler := osdk.NewFunctionHTTPHandler(
		remoteSecret,
		func(_ context.Context, in ontology.CalcEquipmentRiskScoreParams, fnCtx osdk.RemoteFunctionContext) (ontology.CalcEquipmentRiskScoreOutput, error) {
			score := 0.91
			if in.WindowHours < 12 {
				score = 0.45
			}
			return ontology.CalcEquipmentRiskScoreOutput{RiskScore: score, Level: "HIGH"}, nil
		},
	)
	remoteBody := []byte(`{"apiName":"calc_equipment_risk_score","input":{"windowHours":24},"_ontologyContext":{"objectName":"tck_equipment","primaryKey":"EQ-001"}}`)
	remoteTS := "1735689600"
	remoteReq := httptest.NewRequest(http.MethodPost, "/remote-functions/risk", bytes.NewReader(remoteBody))
	remoteReq.Header.Set("Content-Type", "application/json")
	remoteReq.Header.Set("X-LoamBase-Timestamp", remoteTS)
	remoteReq.Header.Set("X-LoamBase-Signature", osdk.SignRemoteFunctionRequest(remoteSecret, remoteTS, remoteBody))
	remoteRec := httptest.NewRecorder()
	remoteHandler.ServeHTTP(remoteRec, remoteReq)
	remoteFunctionOK := remoteRec.Code == http.StatusOK && strings.Contains(remoteRec.Body.String(), `"level":"HIGH"`)

	badRemoteReq := httptest.NewRequest(http.MethodPost, "/remote-functions/risk", bytes.NewReader(remoteBody))
	badRemoteReq.Header.Set("Content-Type", "application/json")
	badRemoteReq.Header.Set("X-LoamBase-Timestamp", remoteTS)
	badRemoteReq.Header.Set("X-LoamBase-Signature", "sha256=0000000000000000000000000000000000000000000000000000000000000000")
	badRemoteRec := httptest.NewRecorder()
	remoteHandler.ServeHTTP(badRemoteRec, badRemoteReq)
	remoteBadSig401 := badRemoteRec.Code == http.StatusUnauthorized
	// #endregion go-dx-repo-stream-remote

	// #region go-write-crud-batch
	// 5. Consolidated Repository CRUD, Sparse Patch (zero-value safe), Batch Write, Ref Link/Unlink & Write Guards
	equipRepo := c.TckEquipment()
	if _, err := equipRepo.Create(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   "EQ-GO-W1",
		EquipName: "Go 写回测试设备 W1",
		Status:    ontology.TckEquipmentStatusRunning,
		LineNo:    3,
		OeePct:    86.0,
	}, osdk.WithMutationIdempotencyKey("go-create-w1")); err != nil {
		return nil, fmt.Errorf("create equipment EQ-GO-W1: %w", err)
	}
	w1Ref := equipRepo.Ref("EQ-GO-W1")
	if _, err := w1Ref.Get(ctx); err != nil {
		return nil, fmt.Errorf("fetch created EQ-GO-W1 failed: %w", err)
	}

	patchW1 := ontology.NewTckEquipmentPatch().
		SetStatus(ontology.TckEquipmentStatusIdle).
		SetOeePct(85.0)
	if _, err := w1Ref.Update(ctx, patchW1, osdk.WithMutationIdempotencyKey("go-update-w1")); err != nil {
		return nil, fmt.Errorf("update equipment EQ-GO-W1: %w", err)
	}
	updatedW1, err := w1Ref.Get(ctx)
	if err != nil {
		return nil, fmt.Errorf("fetch updated EQ-GO-W1 failed: %w", err)
	}
	if updatedW1.Status != ontology.TckEquipmentStatusIdle || updatedW1.OeePct != 85.0 || updatedW1.EquipName != "Go 写回测试设备 W1" {
		return nil, fmt.Errorf("unexpected updated EQ-GO-W1: %+v", updatedW1)
	}

	if _, err := equipRepo.Upsert(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   "EQ-GO-W1",
		EquipName: "Go 写回测试设备 W1",
		Status:    ontology.TckEquipmentStatusRunning,
		OeePct:    89.5,
	}, osdk.WithMutationIdempotencyKey("go-upsert-w1")); err != nil {
		return nil, fmt.Errorf("upsert EQ-GO-W1: %w", err)
	}

	atomicBatch, err := equipRepo.BatchUpsert(ctx, []ontology.TckEquipmentCreateInput{
		{EquipID: "EQ-GO-W2", EquipName: "Go 批量设备 W2", Status: ontology.TckEquipmentStatusRunning, OeePct: 87.0},
		{EquipID: "EQ-GO-W3", EquipName: "Go 批量设备 W3", Status: ontology.TckEquipmentStatusIdle, OeePct: 78.5},
	}, true)
	if err != nil {
		return nil, fmt.Errorf("atomic batch upsert: %w", err)
	}

	nonAtomic := false
	partialBatch, err := equipRepo.BatchWrite(ctx, osdk.BatchWriteRequest{
		Mode:   osdk.BatchWriteModeUpsert,
		Atomic: &nonAtomic,
		Items: []osdk.BatchWriteItem{
			{
				PrimaryKeyValue: "EQ-GO-W4",
				Properties: ontology.TckEquipmentCreateInput{
					EquipID:   "EQ-GO-W4",
					EquipName: "Go 局部成功设备 W4",
					Status:    ontology.TckEquipmentStatusRunning,
					OeePct:    84.0,
				},
			},
			{
				PrimaryKeyValue: "EQ-GO-W5",
				Properties: map[string]any{
					"equip_id":   "EQ-GO-W5",
					"equip_name": "Go 越界设备 W5",
					"oee_pct":    150.0,
				},
			},
		},
	})
	if err != nil {
		return nil, fmt.Errorf("non-atomic batch write: %w", err)
	}
	if partialBatch.SucceededCount != 1 || partialBatch.FailedCount != 1 {
		return nil, fmt.Errorf("expected 1 succeeded & 1 failed, got %+v", partialBatch)
	}

	if _, err := w1Ref.LinkEquipmentWorkOrders(ctx, "WO-GO-W1"); err != nil {
		return nil, fmt.Errorf("link EQ-GO-W1 -> WO-GO-W1: %w", err)
	}
	linkedW1, err := w1Ref.EquipmentWorkOrders(ctx)
	if err != nil || len(linkedW1.Records) != 1 || linkedW1.Records[0].WoID != "WO-GO-W1" {
		return nil, fmt.Errorf("verify linked WO-GO-W1 failed: err=%v records=%+v", err, linkedW1)
	}
	if _, err := w1Ref.UnlinkEquipmentWorkOrders(ctx, "WO-GO-W1"); err != nil {
		return nil, fmt.Errorf("unlink EQ-GO-W1 -> WO-GO-W1: %w", err)
	}

	// Governance write guards: read-only health_grade (400) & member-token write denial (403)
	_, roErr := equipRepo.Query().Create(ctx, map[string]any{
		"equip_id":     "EQ-GO-RO",
		"equip_name":   "Readonly Guard",
		"health_grade": "A",
	})
	var roApiErr *osdk.Error
	readOnlyBlocked400 := errors.As(roErr, &roApiErr) && roApiErr.StatusCode == http.StatusBadRequest

	memberWriteClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:     baseURL,
		Token:       memberToken,
		WorkspaceID: workspaceID,
		TenantID:    tenantID,
		Timeout:     30 * time.Second,
	})
	if err != nil {
		return nil, err
	}
	_, memberWriteErr := memberWriteClient.TckEquipment().Create(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   "EQ-GO-DENY",
		EquipName: "Denied Member Write",
	})
	memberWrite403 := osdk.IsForbidden(memberWriteErr)

	// Clean up all temporary write records
	if _, err := equipRepo.BatchDelete(ctx, []string{"EQ-GO-W2", "EQ-GO-W3", "EQ-GO-W4"}, true); err != nil {
		return nil, fmt.Errorf("batch delete cleanup: %w", err)
	}
	if _, err := w1Ref.Delete(ctx); err != nil {
		return nil, fmt.Errorf("delete EQ-GO-W1 cleanup: %w", err)
	}
	// #endregion go-write-crud-batch

	// #region go-action-2pc
	// 6. Governed Action full 2PC lifecycle via consolidated TckEquipmentRef + Decimal BudgetLimitCny
	eq2Ref := c.TckEquipment().Ref("EQ-002")
	dispatchInput := ontology.TckEquipmentDispatchMaintenanceInput{
		Priority:       "HIGH",
		Reason:         "Go quickstart typed preventive check",
		BudgetLimitCny: json.Number("5000.00"),
	}
	if _, err := eq2Ref.DispatchMaintenanceValidate(ctx, dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001")); err != nil {
		return nil, fmt.Errorf("validate action: %w", err)
	}
	if _, err := eq2Ref.DispatchMaintenanceDryRun(ctx, dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001")); err != nil {
		return nil, fmt.Errorf("dry-run action: %w", err)
	}
	execRes, err := eq2Ref.DispatchMaintenanceExecute(ctx, dispatchInput, osdk.WithIdempotencyKey("go-quickstart-001"))
	if err != nil {
		return nil, fmt.Errorf("execute action: %w", err)
	}
	dispatchOut, _ := osdk.DecodeActionResult[struct {
		Dispatched  bool   `json:"dispatched"`
		WorkOrderID string `json:"workOrderId"`
	}](execRes)

	stagedCommit, err := eq2Ref.DispatchMaintenanceStage(
		ctx,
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

	stagedRollback, err := eq2Ref.DispatchMaintenanceStage(
		ctx,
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

	// #region go-action-plan-media
	// 7. MULTI_INSTANCE Action, Composite ActionPlan 2PC & Tier 2 DMN/Permissions/Media
	batchActionRes, err := c.TckEquipment().Actions().BatchMarkStatusExecute(
		ctx,
		[]string{"EQ-001", "EQ-002"},
		ontology.TckEquipmentBatchMarkStatusInput{TargetStatus: "IDLE"},
		osdk.WithIdempotencyKey("go-batch-status-001"),
	)
	if err != nil {
		return nil, fmt.Errorf("multi-instance batch_mark_status: %w", err)
	}

	stagedPlan, err := c.Raw().Actions().StagePlan(ctx, osdk.ActionStagePlanRequest{
		PlanName:       "go-preventive-plan",
		IdempotencyKey: "go-plan-commit-001",
		Actions: []osdk.ActionStagePlanItem{
			{
				ObjectName:      ontology.ObjectTckEquipment,
				ActionName:      "dispatch_maintenance",
				PrimaryKeyValue: "EQ-001",
				Input:           map[string]any{"priority": "MEDIUM", "reason": "Go ActionPlan step 1", "budget_limit_cny": "3000.00"},
			},
			{
				ObjectName:       ontology.ObjectTckEquipment,
				ActionName:       "batch_mark_status",
				PrimaryKeyValues: []string{"EQ-001", "EQ-002"},
				Input:            map[string]any{"target_status": "IDLE"},
			},
		},
	})
	if err != nil {
		return nil, fmt.Errorf("stage action plan: %w", err)
	}
	planCommitRes, err := c.Raw().Actions().CommitPlan(ctx, stagedPlan.StageID)
	if err != nil {
		return nil, fmt.Errorf("commit action plan: %w", err)
	}

	stagedRbPlan, err := c.Raw().Actions().StagePlan(ctx, osdk.ActionStagePlanRequest{
		PlanName:       "go-rollback-plan",
		IdempotencyKey: "go-plan-rb-001",
		Actions: []osdk.ActionStagePlanItem{
			{
				ObjectName:      ontology.ObjectTckEquipment,
				ActionName:      "dispatch_maintenance",
				PrimaryKeyValue: "EQ-002",
				Input:           map[string]any{"priority": "LOW", "reason": "Go ActionPlan rollback", "budget_limit_cny": "1500.00"},
			},
		},
	})
	if err != nil {
		return nil, fmt.Errorf("stage rollback plan: %w", err)
	}
	planRollbackRes, err := c.Raw().Actions().RollbackPlan(ctx, stagedRbPlan.StageID, "demo rollback")
	if err != nil {
		return nil, fmt.Errorf("rollback action plan: %w", err)
	}

	dmnRes, err := c.Raw().Decision().Evaluate(ctx, "equip_overheat_guard", map[string]any{
		"input": map[string]any{"spindleTempC": 82.0},
	})
	if err != nil {
		return nil, fmt.Errorf("evaluate DMN: %w", err)
	}
	dmnVerdict, _ := dmnRes["verdict"].(string)

	canWrite, err := c.Raw().Permissions().Can(ctx, "OBJECT", ontology.ObjectTckEquipment, "WRITE")
	if err != nil {
		return nil, fmt.Errorf("check RBAC permission: %w", err)
	}

	uploadedAsset, err := c.Raw().Media().Upload(ctx, osdk.MediaUploadRequest{
		ObjectName:      ontology.ObjectTckEquipment,
		ObjectPK:        "EQ-001",
		PropertyAPIName: ontology.TckEquipmentFieldManualDoc,
		FileName:        "go-check.txt",
		MimeType:        "text/plain",
		Content:         []byte("Go media check"),
	})
	if err != nil {
		return nil, fmt.Errorf("upload media: %w", err)
	}
	if err := c.Raw().Media().Unbind(ctx, ontology.ObjectTckEquipment, "EQ-001", uploadedAsset.BindingID); err != nil {
		return nil, fmt.Errorf("unbind media: %w", err)
	}
	// #endregion go-action-plan-media

	// #region go-security-cls
	// 8. 3-PII CLS masking verification on generated TckEquipment via FormatMaskedField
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
		StreamedCount:       streamedCount,
		SearchAroundWoID:    searchAroundWoID,
		SchemaCompatible:    sv.Compatible,
		RemoteFunctionOK:    remoteFunctionOK,
		RemoteBadSig401:     remoteBadSig401,
		CrudPreservedName:   updatedW1.EquipName,
		AtomicBatchOK:       atomicBatch.SucceededCount,
		PartialBatchOK:      partialBatch.SucceededCount,
		PartialBatchFailed:  partialBatch.FailedCount,
		ReadOnlyBlocked400:  readOnlyBlocked400,
		MemberWrite403:      memberWrite403,
		ActionStatus:        execRes.Status,
		WorkOrderID:         dispatchOut.WorkOrderID,
		CommittedStatus:     committedRes.Status,
		RollbackStatus:      rollbackRes.Status,
		ConflictCaught:      conflictCaught,
		BatchActionStatus:   batchActionRes.Status,
		PlanCommitStatus:    planCommitRes.Status,
		PlanRollbackStatus:  planRollbackRes.Status,
		DmnVerdict:          dmnVerdict,
		CanWriteEquipment:   canWrite,
		UploadedAssetID:     uploadedAsset.AssetID,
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
