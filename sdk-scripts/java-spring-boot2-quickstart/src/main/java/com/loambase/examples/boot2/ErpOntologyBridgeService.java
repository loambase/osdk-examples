package com.loambase.examples.boot2;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.loambase.examples.boot2.generated.OntologyClient;
import com.loambase.examples.boot2.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.examples.boot2.generated.enums.TckEquipmentStatus;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreInput;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.boot2.generated.models.TckEquipment;
import com.loambase.examples.boot2.generated.models.TckWorkOrder;
import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.AggregateSpec;
import com.loambase.osdk.runtime.query.FilterExpr;
import com.loambase.osdk.runtime.query.PageResult;
import com.loambase.osdk.runtime.query.SortSpec;
import com.loambase.osdk.runtime.timeseries.TimeSeriesQuery;
import com.loambase.osdk.runtime.timeseries.TimeSeriesResult;
import java.math.BigDecimal;
import java.util.Collections;
import org.springframework.stereotype.Service;

/**
 * Strongly-typed JDK 8 + Spring Boot 2.7 service built on CLI-generated
 * {@link OntologyClient} POJOs (compiled with {@code --release 8}).
 */
@Service
public class ErpOntologyBridgeService {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public static final class AssetStatusAgg {
        @JsonProperty("status")
        private String status;
        @JsonProperty("total_asset_value")
        private BigDecimal totalAssetValue;
        @JsonProperty("equip_count")
        private Long equipCount;

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public BigDecimal getTotalAssetValue() { return totalAssetValue; }
        public void setTotalAssetValue(BigDecimal totalAssetValue) { this.totalAssetValue = totalAssetValue; }
        public Long getEquipCount() { return equipCount; }
        public void setEquipCount(Long equipCount) { this.equipCount = equipCount; }
    }

    private final OntologyClient ontology;

    public ErpOntologyBridgeService(LoambaseClient client) {
        this.ontology = new OntologyClient(client);
    }

    public PageResult<TckEquipment> queryHighOeeEquipment() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        FilterExpr.eq(TckEquipment.FIELD_STATUS, TckEquipmentStatus.RUNNING.getKey()),
                        FilterExpr.gte(TckEquipment.FIELD_OEE_PCT, Integer.valueOf(80))))
                .orderBy(SortSpec.desc(TckEquipment.FIELD_OEE_PCT))
                .limit(20)
                .fetchPage();
    }

    public PageResult<TckEquipment> queryByExtendedOperators() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        FilterExpr.ilike(TckEquipment.FIELD_EQUIP_NAME, "%龙门%"),
                        FilterExpr.geoBbox(TckEquipment.FIELD_LOCATION_POINT, 114.30, 30.59, 114.31, 30.595),
                        FilterExpr.tsAggCompare(TckEquipment.FIELD_SPINDLE_TEMP_TS, "MAX", "GTE", 50.0)))
                .limit(10)
                .fetchPage();
    }

    public PageResult<TckWorkOrder> traverseWorkOrders(String equipId) {
        return ontology.tckEquipment().traverseEquipmentWorkOrders(equipId);
    }

    public PageResult<AssetStatusAgg> aggregateAssetValueByStatus() {
        return ontology.tckEquipment().query()
                .aggregate(
                        Collections.singletonList(AggregateSpec.sum(TckEquipment.FIELD_UNIT_COST_CNY, "total_asset_value")),
                        Collections.singletonList(TckEquipment.FIELD_STATUS),
                        AssetStatusAgg.class);
    }

    public MetricResult evaluateAvgOee() {
        return ontology.tckEquipment().evaluateAvgOeePct();
    }

    public TimeSeriesResult querySpindleTemperature(String equipId) {
        return ontology.tckEquipment().querySpindleTempTs(
                TimeSeriesQuery.builder().primaryKeys(equipId).maxPoints(500).build());
    }

    public CalcEquipmentRiskScoreOutput computeRiskScore(String equipId) {
        return ontology.callCalcEquipmentRiskScoreTyped(
                CalcEquipmentRiskScoreInput.builder()
                        .equipId(equipId)
                        .windowHours(Integer.valueOf(24))
                        .build());
    }

    public ActionResult dispatchMaintenance(String equipId, String priority, String reason, String idempotencyKey) {
        TckEquipmentDispatchMaintenanceInput input = TckEquipmentDispatchMaintenanceInput.builder()
                .priority(priority)
                .reason(reason)
                .budgetLimitCny(new BigDecimal("5000.00"))
                .build();
        ontology.tckEquipment().validateDispatchMaintenance(equipId, input, idempotencyKey);
        ontology.tckEquipment().dryRunDispatchMaintenance(equipId, input, idempotencyKey);
        return ontology.tckEquipment().executeDispatchMaintenance(equipId, input, idempotencyKey);
    }

    public ActionResult stageAndRollbackDemo(String equipId) {
        TckEquipmentDispatchMaintenanceInput input = TckEquipmentDispatchMaintenanceInput.builder()
                .priority("MEDIUM")
                .reason("Boot 2.7 2PC rollback check")
                .budgetLimitCny(new BigDecimal("5000.00"))
                .build();
        ActionResult staged = ontology.tckEquipment().stageDispatchMaintenance(equipId, input, "boot2-2pc-rollback-001");
        return ontology.actions().rollback(staged.getRunId());
    }
}
