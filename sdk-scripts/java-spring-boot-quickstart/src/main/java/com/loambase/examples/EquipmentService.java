package com.loambase.examples;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.loambase.examples.generated.OntologyClient;
import com.loambase.examples.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.examples.generated.enums.TckEquipmentStatus;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreInput;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.generated.models.TckEquipment;
import com.loambase.examples.generated.models.TckWorkOrder;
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
 * Strongly-typed Spring Boot 3 service built on CLI-generated JDK 17 records and {@link OntologyClient}.
 */
@Service
public class EquipmentService {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record AssetStatusAgg(
            @JsonProperty("status") String status,
            @JsonProperty("total_asset_value") BigDecimal totalAssetValue,
            @JsonProperty("equip_count") Long equipCount) {}

    private final OntologyClient ontology;

    public EquipmentService(LoambaseClient client) {
        this.ontology = new OntologyClient(client);
    }

    // #region java-init-query
    public PageResult<TckEquipment> listRunningHighOee() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        FilterExpr.eq(TckEquipment.FIELD_STATUS, TckEquipmentStatus.RUNNING.getKey()),
                        FilterExpr.gte(TckEquipment.FIELD_OEE_PCT, 80)))
                .orderBy(SortSpec.desc(TckEquipment.FIELD_OEE_PCT))
                .limit(20)
                .fetchPage();
    }

    public PageResult<TckEquipment> listByExtendedFilters() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        FilterExpr.ilike(TckEquipment.FIELD_EQUIP_NAME, "%龙门%"),
                        FilterExpr.geoBbox(TckEquipment.FIELD_LOCATION_POINT, 114.30, 30.59, 114.31, 30.595),
                        FilterExpr.tsAggCompare(TckEquipment.FIELD_SPINDLE_TEMP_TS, "MAX", "GTE", 50.0)))
                .limit(10)
                .fetchPage();
    }
    // #endregion java-init-query

    // #region java-traverse-agg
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

    public MetricResult evaluateAvgOeeMetric() {
        return ontology.tckEquipment().evaluateAvgOeePct();
    }
    // #endregion java-traverse-agg

    // #region java-timeseries-function
    public TimeSeriesResult querySpindleTemperature(String equipId) {
        return ontology.tckEquipment().querySpindleTempTs(
                TimeSeriesQuery.builder().primaryKeys(equipId).maxPoints(500).build());
    }

    public CalcEquipmentRiskScoreOutput computeRiskScore(String equipId) {
        return ontology.callCalcEquipmentRiskScoreTyped(new CalcEquipmentRiskScoreInput(equipId, 24));
    }
    // #endregion java-timeseries-function

    // #region java-action-2pc
    public ActionResult dispatchMaintenance(String equipId, String priority, String reason, String idempotencyKey) {
        TckEquipmentDispatchMaintenanceInput input =
                new TckEquipmentDispatchMaintenanceInput(priority, reason, new BigDecimal("5000.00"));
        ontology.tckEquipment().validateDispatchMaintenance(equipId, input, idempotencyKey);
        ontology.tckEquipment().dryRunDispatchMaintenance(equipId, input, idempotencyKey);
        return ontology.tckEquipment().executeDispatchMaintenance(equipId, input, idempotencyKey);
    }

    public ActionResult stageAndRollback(String equipId, String idempotencyKey) {
        TckEquipmentDispatchMaintenanceInput input =
                new TckEquipmentDispatchMaintenanceInput("LOW", "2PC rollback test", new BigDecimal("2500.00"));
        ActionResult staged = ontology.tckEquipment().stageDispatchMaintenance(equipId, input, idempotencyKey);
        return ontology.actions().rollback(staged.getRunId());
    }
    // #endregion java-action-2pc
}
