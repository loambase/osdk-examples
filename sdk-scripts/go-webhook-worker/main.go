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
	ontology *ontology.OntologyClient
}

func NewWebhookWorker(client *ontology.OntologyClient) *WebhookWorker {
	return &WebhookWorker{ontology: client}
}

func (w *WebhookWorker) HandleEvent(ctx context.Context, evt AutomationWebhookEvent) (*WorkerResponse, error) {
	if evt.EventID == "" || evt.PrimaryKey == "" {
		return nil, fmt.Errorf("eventId and primaryKey are required")
	}

	// 1. Strongly-typed equipment context fetch + spindle temperature curve via CLI-generated OntologyClient
	page, err := w.ontology.TckEquipment().
		PrimaryKey(evt.PrimaryKey).
		Limit(1).
		FetchPage(ctx)
	if err != nil {
		return nil, fmt.Errorf("fetch equipment context: %w", err)
	}
	if len(page.Records) == 0 {
		return nil, fmt.Errorf("equipment %q not found", evt.PrimaryKey)
	}
	equip := page.Records[0]

	tsRes, err := w.ontology.QueryTckEquipmentSpindleTempTs(ctx, osdk.TimeSeriesQueryRequest{
		PrimaryKeys: []string{evt.PrimaryKey},
		MaxPoints:   200,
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

	// 2. Strongly-typed Hosted Function invocation via CLI-generated Functions() accessor
	fnRes, err := w.ontology.Functions().CalcEquipmentRiskScoreTyped(ctx, ontology.CalcEquipmentRiskScoreInput{
		EquipID:     evt.PrimaryKey,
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

	// 3. When risk exceeds threshold, dispatch idempotent maintenance Action via CLI-generated TckEquipmentActions()
	if fnRes.Output.RiskScore >= threshold {
		actRes, err := w.ontology.TckEquipmentActions().DispatchMaintenanceExecute(
			ctx,
			evt.PrimaryKey,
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
		dispatchOut, _ := osdk.DecodeActionResult[struct {
			Dispatched  bool   `json:"dispatched"`
			WorkOrderID string `json:"workOrderId"`
		}](actRes)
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
	tokenURL := envOrDefault("LOAMBASE_TOKEN_URL", baseURL+"/oauth/token")
	clientID := envOrDefault("LOAMBASE_CLIENT_ID", "edge-webhook-worker")
	clientSecret := envOrDefault("LOAMBASE_CLIENT_SECRET", "demo-secret")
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

	client, err := ontology.NewOntologyClient(osdk.Config{
		BaseURL:       baseURL,
		TokenProvider: sp,
		WorkspaceID:   workspaceID,
		TenantID:      tenantID,
		Timeout:       30 * time.Second,
	})
	if err != nil {
		log.Fatalf("init loambase ontology client: %v", err)
	}

	mux := http.NewServeMux()
	mux.Handle("/webhooks/automation", NewWebhookWorker(client))
	log.Printf("Loambase Go webhook worker listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}
