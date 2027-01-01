package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"time"

	osdk "github.com/loambase/loambase-osdk-go"
	ontology "github.com/loambase/osdk-examples/go-webhook-worker/generated/ontology"
)

// AutomationWebhookEvent is delivered by a Loambase Automation rule when a sensor/object threshold fires.
type AutomationWebhookEvent struct {
	EventID    string  `json:"eventId"`
	ObjectName string  `json:"objectName"`
	PrimaryKey string  `json:"primaryKey"`
	Trigger    string  `json:"trigger"`
	Threshold  float64 `json:"threshold"`
}

type WorkerResponse struct {
	EventID      string  `json:"eventId"`
	EquipID      string  `json:"equipId"`
	EquipName    string  `json:"equipName"`
	StatusLabel  string  `json:"statusLabel"`
	SeriesPoints int     `json:"seriesPoints"`
	PeakTempC    float64 `json:"peakTempC"`
	RiskScore    float64 `json:"riskScore"`
	RiskLevel    string  `json:"riskLevel"`
	ActionTaken  bool    `json:"actionTaken"`
	ActionRunID  string  `json:"actionRunId,omitempty"`
	ActionStatus string  `json:"actionStatus,omitempty"`
	WorkOrderID  string  `json:"workOrderId,omitempty"`
}

type WebhookWorker struct {
	readClient   *ontology.OntologyClient
	actionClient *ontology.OntologyClient
}

// NewWebhookWorker creates a zero-trust webhook worker:
//   - readClient uses an OAuth2 Service Principal (client_credentials) for governed reads, time-series & risk scoring
//   - actionClient uses a user/agent PAT with explicit action.run scope for executing writeback Actions
//     (falls back to readClient when nil).
func NewWebhookWorker(readClient, actionClient *ontology.OntologyClient) *WebhookWorker {
	if actionClient == nil {
		actionClient = readClient
	}
	return &WebhookWorker{
		readClient:   readClient,
		actionClient: actionClient,
	}
}

func isActionSuccessStatus(status string) bool {
	return status == "SUCCESS" || status == "SUCCEEDED" || status == "COMMITTED"
}

func (w *WebhookWorker) HandleEvent(ctx context.Context, evt AutomationWebhookEvent) (*WorkerResponse, error) {
	if evt.EventID == "" || evt.PrimaryKey == "" {
		return nil, fmt.Errorf("eventId and primaryKey are required")
	}

	// 1. Strongly-typed equipment Ref handle + spindle temperature curve via OAuth2 Service Principal readClient
	eqRef := w.readClient.TckEquipment().Ref(evt.PrimaryKey)
	equip, err := eqRef.Get(ctx)
	if err != nil {
		return nil, fmt.Errorf("fetch equipment context %q: %w", evt.PrimaryKey, err)
	}

	tsRes, err := eqRef.QuerySpindleTempTs(ctx, osdk.TimeSeriesQueryRequest{
		StartTime: "2026-01-01T00:00:00Z",
		EndTime:   "2027-01-01T00:00:00Z",
		MaxPoints: 200,
	})
	if err != nil {
		return nil, fmt.Errorf("query timeseries: %w", err)
	}
	pts := 0
	peakTemp := 0.0
	if len(tsRes.Series) > 0 {
		pts = len(tsRes.Series[0].Points)
		for _, p := range tsRes.Series[0].Points {
			if v, ok := p.Float64(); ok && v > peakTemp {
				peakTemp = v
			}
		}
	}

	// 2. Object-scoped Function invocation directly on eqRef (Service Principal read/compute plane)
	fnRes, err := eqRef.CalcEquipmentRiskScore(ctx, ontology.CalcEquipmentRiskScoreParams{
		WindowHours: 24,
	})
	if err != nil {
		return nil, fmt.Errorf("execute risk function: %w", err)
	}

	threshold := evt.Threshold
	if threshold <= 0 {
		threshold = 0.7
	}

	resp := &WorkerResponse{
		EventID:      evt.EventID,
		EquipID:      equip.EquipID,
		EquipName:    equip.EquipName,
		StatusLabel:  equip.Status.DisplayName(),
		SeriesPoints: pts,
		PeakTempC:    peakTemp,
		RiskScore:    fnRes.Output.RiskScore,
		RiskLevel:    fnRes.Output.Level,
	}

	// 3. When risk exceeds threshold, dispatch idempotent maintenance Action via zero-trust actionClient (PAT)
	if fnRes.Output.RiskScore >= threshold {
		actionRef := w.actionClient.TckEquipment().Ref(evt.PrimaryKey)
		actRes, err := actionRef.DispatchMaintenanceExecute(
			ctx,
			ontology.TckEquipmentDispatchMaintenanceInput{
				Priority:       "HIGH",
				Reason:         fmt.Sprintf("Automated webhook trigger=%s riskScore=%.2f", evt.Trigger, fnRes.Output.RiskScore),
				BudgetLimitCny: json.Number("5000.00"),
			},
			osdk.WithIdempotencyKey("webhook-"+evt.EventID),
		)
		if err != nil {
			return nil, fmt.Errorf("dispatch maintenance action: %w", err)
		}
		// Real backend ActionRunResultVO omits result_json inline; fetch full status via GetRunStatus when needed.
		detailRes := actRes
		if len(actRes.ResultJSON) == 0 && actRes.ActionRunID != "" {
			if statusRes, statusErr := w.actionClient.Raw().Actions().GetRunStatus(ctx, actRes.ActionRunID); statusErr == nil && statusRes != nil {
				detailRes = statusRes
			}
		}
		dispatchOut, _ := osdk.DecodeActionResult[struct {
			Dispatched  bool   `json:"dispatched"`
			WorkOrderID string `json:"workOrderId"`
		}](detailRes)
		resp.ActionTaken = true
		resp.ActionRunID = actRes.ActionRunID
		resp.ActionStatus = actRes.Status
		resp.WorkOrderID = dispatchOut.WorkOrderID
	}

	return resp, nil
}

func (w *WebhookWorker) ServeHTTP(rw http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(rw, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var evt AutomationWebhookEvent
	if err := json.NewDecoder(r.Body).Decode(&evt); err != nil {
		http.Error(rw, "invalid json payload", http.StatusBadRequest)
		return
	}
	out, err := w.HandleEvent(r.Context(), evt)
	if err != nil {
		http.Error(rw, err.Error(), http.StatusBadGateway)
		return
	}
	rw.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(rw).Encode(out)
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func main() {
	baseURL := envOrDefault("LOAMBASE_BASE_URL", "http://127.0.0.1:18080")
	tokenURL := envOrDefault("LOAMBASE_TOKEN_URL", baseURL+"/api/v1/iam/oauth/token")
	clientID := envOrDefault("LOAMBASE_CLIENT_ID", "edge-webhook-worker")
	clientSecret := envOrDefault("LOAMBASE_CLIENT_SECRET", "demo-secret")
	actionToken := os.Getenv("LOAMBASE_TOKEN")
	workspaceID := envOrDefault("LOAMBASE_WORKSPACE_ID", ontology.DefaultWorkspaceID)
	tenantID := envOrDefault("LOAMBASE_TENANT_ID", "tenant-1")
	addr := envOrDefault("LISTEN_ADDR", ":8099")

	sp, err := osdk.NewServicePrincipalTokenProvider(osdk.ServicePrincipalConfig{
		TokenURL:     tokenURL,
		ClientID:     clientID,
		ClientSecret: clientSecret,
		TenantID:     tenantID,
	})
	if err != nil {
		log.Fatalf("init service principal provider: %v", err)
	}

	readClient, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:       baseURL,
		TokenProvider: sp,
		WorkspaceID:   workspaceID,
		TenantID:      tenantID,
		Timeout:       30 * time.Second,
	})
	if err != nil {
		log.Fatalf("init loambase ontology read client: %v", err)
	}

	actionClient := readClient
	if actionToken != "" {
		actionClient, err = ontology.NewOntologyClient(osdk.Config{
			BaseURL:     baseURL,
			Token:       actionToken,
			WorkspaceID: workspaceID,
			TenantID:    tenantID,
			Timeout:     30 * time.Second,
		})
		if err != nil {
			log.Fatalf("init loambase ontology action client: %v", err)
		}
	}

	mux := http.NewServeMux()
	mux.Handle("/webhooks/automation", NewWebhookWorker(readClient, actionClient))
	log.Printf("Loambase Go webhook worker listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}
