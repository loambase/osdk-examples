package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
	ontology "github.com/loambase/osdk-examples/go-quickstart/generated/ontology"
)

type QuickstartReport struct {
	SpAuthOK             bool    `json:"spAuthOk"`
	ValueTypeCount       int     `json:"valueTypeCount"`
	MatchedTotal         int64   `json:"matchedTotal"`
	ExtendedFilterCount  int64   `json:"extendedFilterCount"`
	SampleEquipID        string  `json:"sampleEquipId"`
	SampleStatusLabel    string  `json:"sampleStatusLabel"`
	SampleDecimal        float64 `json:"sampleDecimal"`
	SampleImportUsd      float64 `json:"sampleImportUsd"`
	BoundMediaCount      int     `json:"boundMediaCount"`
	LinkedOrders         int     `json:"linkedOrders"`
	FirstWorkOrder       string  `json:"firstWorkOrder"`
	FirstWorkOrderSev    string  `json:"firstWorkOrderSeverity"`
	AggregateGroups      int     `json:"aggregateGroups"`
	AvgOeePct            float64 `json:"avgOeePct"`
	TimeSeriesPts        int     `json:"timeSeriesPts"`
	FunctionStatus       string  `json:"functionStatus"`
	RiskLevel            string  `json:"riskLevel"`
	StreamedCount        int     `json:"streamedCount"`
	SearchAroundWoID     string  `json:"searchAroundWoId"`
	SchemaCompatible     bool    `json:"schemaCompatible"`
	RemoteFunctionOK     bool    `json:"remoteFunctionOk"`
	RemoteBadSig401      bool    `json:"remoteBadSig401"`
	CrudPreservedName    string  `json:"crudPreservedName"`
	DupPkBlocked409      bool    `json:"dupPkBlocked409"`
	VtViolationBlocked   bool    `json:"vtViolationBlocked400"`
	AtomicBatchOK        int     `json:"atomicBatchOk"`
	AtomicRollbackOK     bool    `json:"atomicRollbackOk"`
	PartialBatchOK       int     `json:"partialBatchOk"`
	PartialBatchFailed   int     `json:"partialBatchFailed"`
	ReadOnlyBlocked400   bool    `json:"readOnlyBlocked400"`
	MemberWrite403       bool    `json:"memberWrite403"`
	ActionStatus         string  `json:"actionStatus"`
	ActionRunID          string  `json:"actionRunId"`
	CommittedStatus      string  `json:"committedStatus"`
	RollbackStatus       string  `json:"rollbackStatus"`
	ConflictCaught       bool    `json:"conflictCaught"`
	BatchActionStatus    string  `json:"batchActionStatus"`
	PlanCommitStatus     string  `json:"planCommitStatus"`
	PlanRollbackStatus   string  `json:"planRollbackStatus"`
	DmnBlocked           bool    `json:"dmnBlocked"`
	DmnVerdict           string  `json:"dmnVerdict"`
	CanWriteEquipment    bool    `json:"canWriteEquipment"`
	UploadedAssetID      string  `json:"uploadedAssetId"`
	MemberRlsTotal       int64   `json:"memberRlsTotal"`
	MaskedPhone          string  `json:"maskedPhone"`
	MaskedEmail          string  `json:"maskedEmail"`
	MaskedIDCard         string  `json:"maskedIdCard"`
	OwnerPhoneMask       string  `json:"ownerPhoneMask"`
	OwnerEmailMask       string  `json:"ownerEmailMask"`
	OperatorIDCardMask   string  `json:"operatorIdCardMask"`
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func isActionSuccessStatus(status string) bool {
	return status == "SUCCESS" || status == "SUCCEEDED" || status == "COMMITTED"
}

func restoreBaselineEquipment(ctx context.Context, c *ontology.OntologyClient) {
	_, _ = c.TckEquipment().Ref("EQ-001").Update(ctx, ontology.NewTckEquipmentPatch().
		SetStatus(ontology.TckEquipmentStatusRunning).
		SetNotesRich("<p>主轴高精度校准完成</p>"))
	_, _ = c.TckEquipment().Ref("EQ-002").Update(ctx, ontology.NewTckEquipmentPatch().
		SetStatus(ontology.TckEquipmentStatusFault).
		SetNotesRich("<p>待换保护镜片</p>"))
}

func validateAll16Types(eq ontology.TckEquipment, boundMedia []osdk.MediaAsset) (float64, float64, error) {
	if eq.EquipID != "EQ-001" || eq.EquipName != "五轴龙门加工中心 A1" {
		return 0, 0, fmt.Errorf("unexpected STRING/PK: %q %q", eq.EquipID, eq.EquipName)
	}
	if eq.Status != ontology.TckEquipmentStatusRunning || eq.Status.DisplayName() != "运行中" {
		return 0, 0, fmt.Errorf("unexpected Enum status: %q (%q)", eq.Status, eq.Status.DisplayName())
	}
	if eq.HealthGrade != "A" || !strings.Contains(eq.NotesRich, "主轴高精度校准完成") {
		return 0, 0, fmt.Errorf("unexpected Derived/RICH_TEXT: %q %q", eq.HealthGrade, eq.NotesRich)
	}
	if eq.LineNo != 1 || eq.CycleCount != 900719925474001 {
		return 0, 0, fmt.Errorf("unexpected INTEGER/LONG: %d %d", eq.LineNo, eq.CycleCount)
	}
	if eq.OeePct != 88.5 || eq.DefectRatePpm != 120.5 || eq.CycleTimeSec != 42.5 ||
		eq.SpindleLengthMm != 1250.0 || eq.MachineMassKg != 8450.5 ||
		eq.InstallLat != 30.5928 || eq.InstallLon != 114.3055 || eq.SpindleTorqueNm != 385.2 {
		return 0, 0, fmt.Errorf("unexpected DOUBLE/ValueType fields on EQ-001: %+v", eq)
	}
	costVal, costErr := eq.UnitCostCny.Float64()
	usdVal, usdErr := eq.ImportPriceUsd.Float64()
	if costErr != nil || math.Abs(costVal-1250000.75) > 0.001 || usdErr != nil || math.Abs(usdVal-173611.21) > 0.001 {
		return 0, 0, fmt.Errorf("unexpected DECIMAL fields: %q %q", eq.UnitCostCny, eq.ImportPriceUsd)
	}
	if !eq.IsCritical || !strings.HasPrefix(eq.CommissionedDate, "2024-03-15") || !strings.HasPrefix(eq.LastHeartbeatAt, "2026-12-30") {
		return 0, 0, fmt.Errorf("unexpected BOOLEAN/DATE/TIMESTAMP: %v %q %q", eq.IsCritical, eq.CommissionedDate, eq.LastHeartbeatAt)
	}
	if len(eq.Tags) != 2 || eq.SpecPayload["vendor"] != "Shenyang-CNC" {
		return 0, 0, fmt.Errorf("unexpected ARRAY/STRUCT: %v %v", eq.Tags, eq.SpecPayload)
	}
	if eq.LocationPoint["type"] != "Point" || eq.SafetyZone["type"] != "Polygon" {
		return 0, 0, fmt.Errorf("unexpected GEOPOINT/GEOSHAPE: %v %v", eq.LocationPoint, eq.SafetyZone)
	}
	hasManual := eq.ManualDoc != ""
	photoCnt := len(eq.InspectionPhotos)
	for _, m := range boundMedia {
		if m.PropertyAPIName == ontology.TckEquipmentFieldManualDoc {
			hasManual = true
		} else if m.PropertyAPIName == ontology.TckEquipmentFieldInspectionPhotos {
			photoCnt++
		}
	}
	if len(boundMedia) < 1 || !hasManual || photoCnt < 2 {
		return 0, 0, fmt.Errorf("unexpected MEDIA_REF/MEDIA_LIST: bound=%d hasManual=%v photoCnt=%d", len(boundMedia), hasManual, photoCnt)
	}
	if !strings.HasPrefix(eq.OwnerPhone, "138") || !strings.HasSuffix(eq.OwnerPhone, "8001") ||
		!strings.Contains(eq.OwnerEmail, "@example.com") ||
		!strings.HasPrefix(eq.OperatorIDCard, "4201") || !strings.HasSuffix(eq.OperatorIDCard, "1234") ||
		eq.TwinPortalURL != "https://twin.example.com/equip/EQ-001" {
		return 0, 0, fmt.Errorf("unexpected PII/URL fields: %q %q %q %q", eq.OwnerPhone, eq.OwnerEmail, eq.OperatorIDCard, eq.TwinPortalURL)
	}
	return costVal, usdVal, nil
}

func runQuickstart(ctx context.Context, baseURL, adminToken, memberToken, workspaceID, tenantID string) (*QuickstartReport, error) {
	runTag := envOrDefault("LOAMBASE_RUN_TAG", fmt.Sprintf("%x", time.Now().UnixNano()))
	tokenURL := envOrDefault("LOAMBASE_TOKEN_URL", baseURL+"/api/v1/iam/oauth/token")
	clientID := envOrDefault("LOAMBASE_CLIENT_ID", "go-quickstart-service")
	clientSecret := envOrDefault("LOAMBASE_CLIENT_SECRET", "demo-secret")

	// #region go-init-query
	// 0. Service Principal OAuth2 client_credentials provider + CLI-generated OntologyClient
	spProvider, err := osdk.NewServicePrincipalTokenProvider(osdk.ServicePrincipalConfig{
		TokenURL:     tokenURL,
		ClientID:     clientID,
		ClientSecret: clientSecret,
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
	boundMedia, err := c.Raw().Media().List(ctx, ontology.ObjectTckEquipment, "EQ-001", "")
	if err != nil {
		return nil, fmt.Errorf("list EQ-001 media: %w", err)
	}
	sampleDecimal, sampleImportUsd, err := validateAll16Types(eq, boundMedia)
	if err != nil {
		return nil, err
	}

	// Extended Typed Field predicates: ILike, ARRAY Contains, GeoBbox, TsHasData, TsAggCompare
	extPage, err := c.TckEquipment().Query().
		Where(
			ontology.TckEquipmentFields.EquipName.ILike("%龙门%"),
			ontology.TckEquipmentFields.Tags.Contains("cnc-5axis"),
			ontology.TckEquipmentFields.LocationPoint.GeoBbox(114.30, 30.59, 114.31, 30.595),
			ontology.TckEquipmentFields.SpindleTempTs.TsHasData(nil),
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
		if wo.Severity != ontology.TckWorkOrderSeverityHigh || wo.PlannedDurationMin != 90.0 || !strings.Contains(wo.AssigneeEmail, "@example.com") {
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
	// 4. Consolidated TckEquipmentRef Time-Series query (with StartTime/EndTime) & Object-scoped Function execution
	eqRef := c.TckEquipment().Ref("EQ-001")
	tsRes, err := eqRef.QuerySpindleTempTs(ctx, osdk.TimeSeriesQueryRequest{
		StartTime: "2026-01-01T00:00:00Z",
		EndTime:   "2027-01-01T00:00:00Z",
		MaxPoints: 500,
	})
	if err != nil {
		return nil, fmt.Errorf("query timeseries: %w", err)
	}
	tsPts := 0
	if len(tsRes.Series) > 0 {
		tsPts = len(tsRes.Series[0].Points)
	}

	fnRes, err := spClient.TckEquipment().Ref("EQ-001").CalcEquipmentRiskScore(ctx, ontology.CalcEquipmentRiskScoreParams{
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
	// 5. Consolidated Repository CRUD, Duplicate PK (409), ValueType (400), Sparse Patch,
	//    Atomic Rollback, Partial Batch, Real WorkOrder Link/Unlink & Write Guards
	equipRepo := c.TckEquipment()
	pk1 := "EQ-GO-W1-" + runTag
	pk2 := "EQ-GO-W2-" + runTag
	pk3 := "EQ-GO-W3-" + runTag
	pk4 := "EQ-GO-W4-" + runTag
	pk5 := "EQ-GO-W5-" + runTag
	pkAtom := "EQ-GO-ATOM-" + runTag
	woPk := "WO-GO-W1-" + runTag

	defer func() {
		cleanCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		_, _ = c.TckWorkOrder().Ref(woPk).Delete(cleanCtx)
		_, _ = equipRepo.BatchDelete(cleanCtx, []string{pk2, pk3, pk4, pkAtom}, true)
		_, _ = equipRepo.Ref(pk1).Delete(cleanCtx)
	}()

	if _, err := equipRepo.Create(ctx, ontology.TckEquipmentCreateInput{
		EquipID:          pk1,
		EquipName:        "Go 写回测试设备 W1",
		Status:           ontology.TckEquipmentStatusRunning,
		LineNo:           3,
		OeePct:           86.0,
		SpindleTorqueNm:  350.0,
		UnitCostCny:      json.Number("950000.50"),
		IsCritical:       true,
		CommissionedDate: "2025-06-01",
		LastHeartbeatAt:  "2026-06-15T10:00:00Z",
		Tags:             []any{"go-crud", "cnc-5axis"},
		SpecPayload:      map[string]any{"powerKw": 30.5, "vendor": "OSDK-Go-Test"},
		LocationPoint:    map[string]any{"type": "Point", "coordinates": []float64{114.306, 30.593}},
		SafetyZone: map[string]any{
			"type": "Polygon",
			"coordinates": [][][]float64{{
				{114.30, 30.59}, {114.31, 30.59}, {114.31, 30.60}, {114.30, 30.60}, {114.30, 30.59},
			}},
		},
	}, osdk.WithMutationIdempotencyKey("go-create-"+pk1)); err != nil {
		return nil, fmt.Errorf("create equipment %s: %w", pk1, err)
	}
	w1Ref := equipRepo.Ref(pk1)
	if _, err := w1Ref.Get(ctx); err != nil {
		return nil, fmt.Errorf("fetch created %s failed: %w", pk1, err)
	}

	// Duplicate PK create rejected (409)
	_, dupErr := equipRepo.Create(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   "EQ-001",
		EquipName: "Duplicate PK Guard",
	})
	dupPkBlocked409 := osdk.IsConflict(dupErr)

	// ValueType constraint violation rejected (400)
	_, vtErr := equipRepo.Create(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   "EQ-GO-VT-" + runTag,
		EquipName: "ValueType Guard",
		OeePct:    150.0,
	})
	var vtApiErr *osdk.Error
	vtViolationBlocked := errors.As(vtErr, &vtApiErr) && vtApiErr.StatusCode == http.StatusBadRequest

	patchW1 := ontology.NewTckEquipmentPatch().
		SetStatus(ontology.TckEquipmentStatusIdle).
		SetOeePct(85.0)
	if _, err := w1Ref.Update(ctx, patchW1, osdk.WithMutationIdempotencyKey("go-update-"+pk1)); err != nil {
		return nil, fmt.Errorf("update equipment %s: %w", pk1, err)
	}
	updatedW1, err := w1Ref.Get(ctx)
	if err != nil {
		return nil, fmt.Errorf("fetch updated %s failed: %w", pk1, err)
	}
	if updatedW1.Status != ontology.TckEquipmentStatusIdle || updatedW1.OeePct != 85.0 || updatedW1.EquipName != "Go 写回测试设备 W1" {
		return nil, fmt.Errorf("unexpected updated %s: %+v", pk1, updatedW1)
	}

	if _, err := equipRepo.Upsert(ctx, ontology.TckEquipmentCreateInput{
		EquipID:   pk1,
		EquipName: "Go 写回测试设备 W1",
		Status:    ontology.TckEquipmentStatusRunning,
		OeePct:    89.5,
	}, osdk.WithMutationIdempotencyKey("go-upsert-"+pk1)); err != nil {
		return nil, fmt.Errorf("upsert %s: %w", pk1, err)
	}

	atomicBatch, err := equipRepo.BatchUpsert(ctx, []ontology.TckEquipmentCreateInput{
		{EquipID: pk2, EquipName: "Go 批量设备 W2", Status: ontology.TckEquipmentStatusRunning, OeePct: 87.0},
		{EquipID: pk3, EquipName: "Go 批量设备 W3", Status: ontology.TckEquipmentStatusIdle, OeePct: 78.5},
	}, true)
	if err != nil {
		return nil, fmt.Errorf("atomic batch upsert: %w", err)
	}

	// Atomic batch rollback proof: valid item 0 + duplicate PK EQ-001 -> must fail AND roll back item 0
	atomicTrue := true
	_, atomRbErr := equipRepo.BatchWrite(ctx, osdk.BatchWriteRequest{
		Mode:   osdk.BatchWriteModeCreate,
		Atomic: &atomicTrue,
		Items: []osdk.BatchWriteItem{
			{
				PrimaryKeyValue: pkAtom,
				Properties: ontology.TckEquipmentCreateInput{
					EquipID:   pkAtom,
					EquipName: "Go Atomic Rollback Probe",
					Status:    ontology.TckEquipmentStatusRunning,
					OeePct:    85.0,
				},
			},
			{
				PrimaryKeyValue: "EQ-001",
				Properties: ontology.TckEquipmentCreateInput{
					EquipID:   "EQ-001",
					EquipName: "Duplicate EQ-001 Triggers Rollback",
					Status:    ontology.TckEquipmentStatusRunning,
					OeePct:    80.0,
				},
			},
		},
	})
	atomCheckPage, err := equipRepo.Query().Where(ontology.TckEquipmentFields.EquipID.Eq(pkAtom)).Limit(5).FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("verify atomic rollback absence: %w", err)
	}
	atomicRollbackOK := atomRbErr != nil && len(atomCheckPage.Records) == 0

	nonAtomic := false
	partialBatch, err := equipRepo.BatchWrite(ctx, osdk.BatchWriteRequest{
		Mode:   osdk.BatchWriteModeUpsert,
		Atomic: &nonAtomic,
		Items: []osdk.BatchWriteItem{
			{
				PrimaryKeyValue: pk4,
				Properties: ontology.TckEquipmentCreateInput{
					EquipID:   pk4,
					EquipName: "Go 局部成功设备 W4",
					Status:    ontology.TckEquipmentStatusRunning,
					OeePct:    84.0,
				},
			},
			{
				PrimaryKeyValue: pk5,
				Properties: map[string]any{
					"equip_id":   pk5,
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

	// Create real target tck_work_order before link -> traverse -> unlink -> delete
	if _, err := c.TckWorkOrder().Create(ctx, ontology.TckWorkOrderCreateInput{
		WoID:               woPk,
		EquipID:            pk1,
		Severity:           ontology.TckWorkOrderSeverityHigh,
		EstimatedCost:      json.Number("1200.00"),
		PlannedDurationMin: 60.0,
		AssigneeEmail:      "ops@example.com",
	}); err != nil {
		return nil, fmt.Errorf("create temp work order %s: %w", woPk, err)
	}
	if _, err := w1Ref.LinkEquipmentWorkOrders(ctx, woPk); err != nil {
		return nil, fmt.Errorf("link %s -> %s: %w", pk1, woPk, err)
	}
	linkedW1, err := w1Ref.EquipmentWorkOrders(ctx)
	if err != nil || len(linkedW1.Records) != 1 || linkedW1.Records[0].WoID != woPk {
		return nil, fmt.Errorf("verify linked %s failed: err=%v records=%+v", woPk, err, linkedW1)
	}
	if _, err := w1Ref.UnlinkEquipmentWorkOrders(ctx, woPk); err != nil {
		return nil, fmt.Errorf("unlink %s -> %s: %w", pk1, woPk, err)
	}
	if _, err := c.TckWorkOrder().Ref(woPk).Delete(ctx); err != nil {
		return nil, fmt.Errorf("delete temp work order %s: %w", woPk, err)
	}
	afterUnlinkW1, err := w1Ref.EquipmentWorkOrders(ctx)
	if err != nil || len(afterUnlinkW1.Records) != 0 {
		return nil, fmt.Errorf("expected 0 linked orders after unlink+delete, got err=%v records=%+v", err, afterUnlinkW1)
	}

	// Governance write guards: read-only health_grade (400) & member-token write denial (403)
	_, roErr := equipRepo.Query().Create(ctx, map[string]any{
		"equip_id":     "EQ-GO-RO-" + runTag,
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
		EquipID:   "EQ-GO-DENY-" + runTag,
		EquipName: "Denied Member Write",
	})
	memberWrite403 := osdk.IsForbidden(memberWriteErr)

	// Clean up temporary write records immediately
	if _, err := equipRepo.BatchDelete(ctx, []string{pk2, pk3, pk4}, true); err != nil {
		return nil, fmt.Errorf("batch delete cleanup: %w", err)
	}
	if _, err := w1Ref.Delete(ctx); err != nil {
		return nil, fmt.Errorf("delete %s cleanup: %w", pk1, err)
	}
	// #endregion go-write-crud-batch

	// #region go-action-2pc
	// 6. Governed Action full 2PC lifecycle, Idempotency 409, MULTI_INSTANCE & ActionPlan
	defer func() {
		restoreCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		restoreBaselineEquipment(restoreCtx, c)
	}()

	eq2Ref := c.TckEquipment().Ref("EQ-002")
	execIdemKey := "go-quickstart-" + runTag
	dispatchInput := ontology.TckEquipmentDispatchMaintenanceInput{
		Priority:       "HIGH",
		Reason:         "Go quickstart typed preventive check",
		BudgetLimitCny: json.Number("5000.00"),
	}
	if _, err := eq2Ref.DispatchMaintenanceValidate(ctx, dispatchInput, osdk.WithIdempotencyKey(execIdemKey)); err != nil {
		return nil, fmt.Errorf("validate action: %w", err)
	}
	if _, err := eq2Ref.DispatchMaintenanceDryRun(ctx, dispatchInput, osdk.WithIdempotencyKey(execIdemKey)); err != nil {
		return nil, fmt.Errorf("dry-run action: %w", err)
	}
	execRes, err := eq2Ref.DispatchMaintenanceExecute(ctx, dispatchInput, osdk.WithIdempotencyKey(execIdemKey))
	if err != nil {
		return nil, fmt.Errorf("execute action: %w", err)
	}
	if !isActionSuccessStatus(execRes.Status) || execRes.ActionRunID == "" {
		return nil, fmt.Errorf("unexpected execute action result: %+v", execRes)
	}
	runStatusRes, err := c.Raw().Actions().GetRunStatus(ctx, execRes.ActionRunID)
	if err != nil || !isActionSuccessStatus(runStatusRes.Status) {
		return nil, fmt.Errorf("verify action run status failed: err=%v res=%+v", err, runStatusRes)
	}

	// 409 Idempotency-Key conflict: same key with different payload must fail with 409 on both live & mock
	_, conflictErr := eq2Ref.DispatchMaintenanceExecute(
		ctx,
		ontology.TckEquipmentDispatchMaintenanceInput{
			Priority:       "LOW",
			Reason:         "Conflicting payload reusing go idempotency key",
			BudgetLimitCny: json.Number("1000.00"),
		},
		osdk.WithIdempotencyKey(execIdemKey),
	)
	conflictCaught := osdk.IsConflict(conflictErr)

	stagedCommit, err := eq2Ref.DispatchMaintenanceStage(
		ctx,
		ontology.TckEquipmentDispatchMaintenanceInput{Priority: "MEDIUM", Reason: "Go 2PC commit", BudgetLimitCny: json.Number("5000.00")},
		osdk.WithIdempotencyKey("go-quickstart-2pc-commit-"+runTag),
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
		osdk.WithIdempotencyKey("go-quickstart-2pc-rollback-"+runTag),
	)
	if err != nil {
		return nil, fmt.Errorf("stage action for rollback: %w", err)
	}
	rollbackRes, err := c.Raw().Actions().Rollback(ctx, stagedRollback.ActionRunID)
	if err != nil {
		return nil, fmt.Errorf("rollback action: %w", err)
	}
	// #endregion go-action-2pc

	// #region go-action-plan-media
	// 7. MULTI_INSTANCE Action, Composite ActionPlan 2PC & Tier 2 DMN/Permissions/Media
	batchActionRes, err := c.TckEquipment().Actions().BatchMarkStatusExecute(
		ctx,
		[]string{"EQ-001", "EQ-002"},
		ontology.TckEquipmentBatchMarkStatusInput{TargetStatus: "IDLE"},
		osdk.WithIdempotencyKey("go-batch-status-"+runTag),
	)
	if err != nil {
		return nil, fmt.Errorf("multi-instance batch_mark_status: %w", err)
	}
	restoreBaselineEquipment(ctx, c)

	stagedPlan, err := c.Raw().Actions().StagePlan(ctx, osdk.ActionStagePlanRequest{
		PlanName:       "go-preventive-plan",
		IdempotencyKey: "go-plan-commit-" + runTag,
		Actions: []osdk.ActionStagePlanItem{
			{
				ObjectName:      ontology.ObjectTckEquipment,
				ActionName:      "dispatch_maintenance",
				PrimaryKeyValue: "EQ-002",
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
	restoreBaselineEquipment(ctx, c)

	stagedRbPlan, err := c.Raw().Actions().StagePlan(ctx, osdk.ActionStagePlanRequest{
		PlanName:       "go-rollback-plan",
		IdempotencyKey: "go-plan-rb-" + runTag,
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

	dmnVerdictObj, err := c.Raw().Decision().EvaluateVerdict(ctx, "equip_overheat_guard", osdk.DecisionEvaluateRequest{
		ObjectID:          "EQ-001",
		EvidenceOverrides: map[string]any{"spindleTempC": 82.0},
	})
	if err != nil {
		return nil, fmt.Errorf("evaluate DMN: %w", err)
	}
	dmnVerdict := dmnVerdictObj.EffectiveVerdict()
	dmnBlocked := dmnVerdict == "BLOCK" || dmnVerdictObj.Status == "GATE_SHORT_CIRCUIT" || dmnVerdictObj.IsGateTriggered()

	canWrite, err := c.Raw().Permissions().Can(ctx, "OBJECT", ontology.ObjectTckEquipment, "WRITE")
	if err != nil {
		return nil, fmt.Errorf("check RBAC permission: %w", err)
	}

	// Upload & unbind temp media on EQ-002 so EQ-001's seeded manual_doc binding remains untouched
	syncIndexFalse := false
	uploadedAsset, err := c.Raw().Media().Upload(ctx, osdk.MediaUploadRequest{
		ObjectName:      ontology.ObjectTckEquipment,
		ObjectPK:        "EQ-002",
		PropertyAPIName: ontology.TckEquipmentFieldManualDoc,
		FileName:        "go-check-" + runTag + ".txt",
		MimeType:        "text/plain",
		Content:         []byte("Go media check " + runTag),
		SyncIndex:       &syncIndexFalse,
	})
	if err != nil {
		return nil, fmt.Errorf("upload media: %w", err)
	}
	if uploadedAsset.BindingID != "" {
		if err := c.Raw().Media().Unbind(ctx, ontology.ObjectTckEquipment, "EQ-002", uploadedAsset.BindingID); err != nil {
			return nil, fmt.Errorf("unbind media: %w", err)
		}
	}
	// #endregion go-action-plan-media

	// #region go-security-cls
	// 8. WS_MEMBER RLS + 3-PII CLS masking verification on generated TckEquipment via FormatMaskedField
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
		SampleDecimal:       sampleDecimal,
		SampleImportUsd:     sampleImportUsd,
		BoundMediaCount:     len(boundMedia),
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
		DupPkBlocked409:     dupPkBlocked409,
		VtViolationBlocked:  vtViolationBlocked,
		AtomicBatchOK:       atomicBatch.SucceededCount,
		AtomicRollbackOK:    atomicRollbackOK,
		PartialBatchOK:      partialBatch.SucceededCount,
		PartialBatchFailed:  partialBatch.FailedCount,
		ReadOnlyBlocked400:  readOnlyBlocked400,
		MemberWrite403:      memberWrite403,
		ActionStatus:        execRes.Status,
		ActionRunID:         execRes.ActionRunID,
		CommittedStatus:     committedRes.Status,
		RollbackStatus:      rollbackRes.Status,
		ConflictCaught:      conflictCaught,
		BatchActionStatus:   batchActionRes.Status,
		PlanCommitStatus:    planCommitRes.Status,
		PlanRollbackStatus:  planRollbackRes.Status,
		DmnBlocked:          dmnBlocked,
		DmnVerdict:          dmnVerdict,
		CanWriteEquipment:   canWrite,
		UploadedAssetID:     uploadedAsset.AssetID,
		MemberRlsTotal:      maskedPage.Total,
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
