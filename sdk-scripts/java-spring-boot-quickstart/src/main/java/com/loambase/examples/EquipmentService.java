package com.loambase.examples;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.loambase.examples.generated.OntologyClient;
import com.loambase.examples.generated.actions.TckEquipmentBatchMarkStatusInput;
import com.loambase.examples.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.examples.generated.enums.TckEquipmentStatus;
import com.loambase.examples.generated.enums.TckWorkOrderSeverity;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreParams;
import com.loambase.examples.generated.models.TckEquipment;
import com.loambase.examples.generated.models.TckEquipmentCreateInput;
import com.loambase.examples.generated.models.TckEquipmentPatch;
import com.loambase.examples.generated.models.TckWorkOrder;
import com.loambase.examples.generated.models.TckWorkOrderCreateInput;
import com.loambase.examples.generated.repositories.TckEquipmentRef;
import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.SchemaVerificationResult;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.action.ActionStagePlanItem;
import com.loambase.osdk.runtime.action.ActionStagePlanRequest;
import com.loambase.osdk.runtime.action.ActionStagePlanResult;
import com.loambase.osdk.runtime.decision.DecisionVerdict;
import com.loambase.osdk.runtime.error.LoambaseException;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.mutation.BatchWriteItem;
import com.loambase.osdk.runtime.mutation.BatchWriteMode;
import com.loambase.osdk.runtime.mutation.BatchWriteRequest;
import com.loambase.osdk.runtime.mutation.BatchWriteResult;
import com.loambase.osdk.runtime.query.AggregateSpec;
import com.loambase.osdk.runtime.query.FilterExpr;
import com.loambase.osdk.runtime.query.PageResult;
import com.loambase.osdk.runtime.remote.LoambaseFunction;
import com.loambase.osdk.runtime.remote.RemoteFunctionContext;
import com.loambase.osdk.runtime.remote.RemoteFunctionDispatcher;
import com.loambase.osdk.runtime.remote.RemoteFunctionVerifier;
import com.loambase.osdk.runtime.timeseries.TimeSeriesQuery;
import com.loambase.osdk.runtime.timeseries.TimeSeriesResult;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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

    public static final class RemoteRiskScoringHandler {
        @LoambaseFunction(apiName = "calc_equipment_risk_score")
        public CalcEquipmentRiskScoreOutput score(CalcEquipmentRiskScoreParams params, RemoteFunctionContext ctx) {
            int hours = (params != null && params.windowHours() != null) ? params.windowHours() : 24;
            double score = hours >= 24 ? 0.91 : 0.45;
            return new CalcEquipmentRiskScoreOutput(score, "HIGH");
        }
    }

    private final OntologyClient ontology;

    public EquipmentService(LoambaseClient client) {
        this.ontology = new OntologyClient(client);
    }

    // #region java-init-query
    public PageResult<TckEquipment> listRunningHighOee() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        TckEquipment.STATUS.eq(TckEquipmentStatus.RUNNING),
                        TckEquipment.OEE_PCT.gte(80.0)))
                .orderBy(TckEquipment.OEE_PCT.desc())
                .limit(20)
                .fetchPage();
    }

    public PageResult<TckEquipment> listByExtendedFilters() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        TckEquipment.EQUIP_NAME.ilike("%龙门%"),
                        TckEquipment.TAGS.contains("cnc-5axis"),
                        TckEquipment.LOCATION_POINT.geoBbox(114.30, 30.59, 114.31, 30.595),
                        TckEquipment.SPINDLE_TEMP_TS.tsHasData(),
                        TckEquipment.SPINDLE_TEMP_TS.tsAggCompare("MAX", "GTE", 50.0)))
                .limit(10)
                .fetchPage();
    }
    // #endregion java-init-query

    // #region java-traverse-agg
    public PageResult<TckWorkOrder> traverseWorkOrders(String equipId) {
        return ontology.tckEquipment().ref(equipId).traverseEquipmentWorkOrders();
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
        TckEquipmentRef eq = ontology.tckEquipment().ref(equipId);
        return eq.querySpindleTempTs(TimeSeriesQuery.builder()
                .startTime("2026-01-01T00:00:00Z")
                .endTime("2027-01-01T00:00:00Z")
                .maxPoints(500)
                .build());
    }

    public List<Map<String, Object>> listEquipmentMedia(String equipId) {
        return ontology.media().list(TckEquipment.OBJECT_NAME, equipId);
    }

    public void restoreBaselineEquipment() {
        ontology.tckEquipment().update(
                "EQ-001",
                TckEquipmentPatch.builder()
                        .status(TckEquipmentStatus.RUNNING)
                        .notesRich("<p>主轴高精度校准完成</p>")
                        .build());
        ontology.tckEquipment().update(
                "EQ-002",
                TckEquipmentPatch.builder()
                        .status(TckEquipmentStatus.FAULT)
                        .notesRich("<p>待换保护镜片</p>")
                        .build());
    }

    public CalcEquipmentRiskScoreOutput computeRiskScore(String equipId) {
        TckEquipmentRef eq = ontology.tckEquipment().ref(equipId);
        return eq.calcEquipmentRiskScore(new CalcEquipmentRiskScoreParams(24));
    }
    // #endregion java-timeseries-function

    // #region java-dx-ref-stream-remote
    public Map<String, Object> verifyDxStreamSearchAroundSchemaAndRemote() {
        List<TckEquipment> streamed = ontology.tckEquipment().query().stream(1).toList();

        PageResult<TckWorkOrder> highOrders = ontology.tckEquipment()
                .searchAroundEquipmentWorkOrders(
                        ontology.tckEquipment().query().where(TckEquipment.STATUS.eq(TckEquipmentStatus.RUNNING)))
                .where(TckWorkOrder.SEVERITY.eq(TckWorkOrderSeverity.HIGH))
                .fetchPage();

        SchemaVerificationResult sv = ontology.verifySchema();

        Clock fixedClock = Clock.fixed(Instant.ofEpochSecond(1735689600L), ZoneOffset.UTC);
        RemoteFunctionVerifier verifier = new RemoteFunctionVerifier("boot3-hmac-secret", 300L, fixedClock);
        RemoteFunctionDispatcher dispatcher = RemoteFunctionDispatcher.builder()
                .verifier(verifier)
                .build()
                .registerBean(new RemoteRiskScoringHandler());

        String reqBody = "{\"input\":{\"windowHours\":24},\"objectName\":\"tck_equipment\",\"primaryKey\":\"EQ-001\"}";
        String ts = "1735689600";
        Map<String, String> validHeaders = new LinkedHashMap<>();
        validHeaders.put(RemoteFunctionVerifier.HEADER_TIMESTAMP, ts);
        validHeaders.put(RemoteFunctionVerifier.HEADER_SIGNATURE, verifier.sign(ts, reqBody));
        String dispatchJson = dispatcher.dispatch("calc_equipment_risk_score", validHeaders, reqBody);

        Map<String, String> badHeaders = new LinkedHashMap<>(validHeaders);
        badHeaders.put(RemoteFunctionVerifier.HEADER_SIGNATURE, "sha256=0000");
        int badSigStatus = 0;
        try {
            dispatcher.dispatch("calc_equipment_risk_score", badHeaders, reqBody);
        } catch (LoambaseException ex) {
            badSigStatus = ex.getStatusCode();
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("streamedCount", streamed.size());
        out.put("searchAroundTotal", highOrders.getTotal());
        out.put("searchAroundWoId", highOrders.getRecords().isEmpty() ? null : highOrders.getRecords().get(0).woId());
        out.put("schemaMatched", sv.isMatched());
        out.put("remoteDispatchJson", dispatchJson);
        out.put("remoteBadSigStatus", badSigStatus);
        return out;
    }
    // #endregion java-dx-ref-stream-remote

    // #region java-write-crud-batch
    public Map<String, Object> runGovernedWriteLifecycle(String prefix, String runTag) {
        String pk1 = prefix + "1-" + runTag;
        String pk2 = prefix + "2-" + runTag;
        String pk3 = prefix + "3-" + runTag;
        String pk4 = prefix + "4-" + runTag;
        String pkBad = prefix + "5-" + runTag;
        String pkAtom = prefix + "ATOM-" + runTag;
        String woPk = "WO-" + prefix.replace("EQ-", "") + "1-" + runTag;

        Map<String, Object> specPayload = Map.of("powerKw", 30.5, "vendor", "OSDK-Java17-Test");
        Map<String, Object> locPoint = Map.of("type", "Point", "coordinates", List.of(114.306, 30.593));
        Map<String, Object> safetyZone = Map.of(
                "type", "Polygon",
                "coordinates", List.of(List.of(
                        List.of(114.30, 30.59),
                        List.of(114.31, 30.59),
                        List.of(114.31, 30.60),
                        List.of(114.30, 30.60),
                        List.of(114.30, 30.59))));

        try {
            TckEquipmentCreateInput createInput = TckEquipmentCreateInput.builder()
                    .equipId(pk1)
                    .equipName("Java 17 写回测试设备 W1")
                    .status(TckEquipmentStatus.RUNNING)
                    .lineNo(3)
                    .oeePct(86.0)
                    .spindleTorqueNm(350.0)
                    .unitCostCny(new BigDecimal("950000.50"))
                    .isCritical(true)
                    .commissionedDate(LocalDate.parse("2025-06-01"))
                    .lastHeartbeatAt(Instant.parse("2026-06-15T10:00:00Z"))
                    .tags(List.of("java17-crud", "cnc-5axis"))
                    .specPayload(specPayload)
                    .locationPoint(locPoint)
                    .safetyZone(safetyZone)
                    .build();
            ontology.tckEquipment().create(createInput, "java17-create-" + pk1);
            TckEquipment created = ontology.tckEquipment().getByPrimaryKey(pk1).orElseThrow();

            // Duplicate PK create rejected (409)
            int dupPkStatus = 0;
            try {
                ontology.tckEquipment().create(TckEquipmentCreateInput.builder()
                        .equipId("EQ-001")
                        .equipName("Duplicate PK Guard")
                        .build());
            } catch (LoambaseException ex) {
                dupPkStatus = ex.getStatusCode();
            }

            // ValueType constraint violation rejected (400)
            int vtViolationStatus = 0;
            try {
                ontology.tckEquipment().create(TckEquipmentCreateInput.builder()
                        .equipId(prefix + "VT-" + runTag)
                        .equipName("ValueType Guard")
                        .oeePct(150.0)
                        .build());
            } catch (LoambaseException ex) {
                vtViolationStatus = ex.getStatusCode();
            }

            TckEquipmentPatch patch = TckEquipmentPatch.builder()
                    .status(TckEquipmentStatus.IDLE)
                    .oeePct(84.0)
                    .build();
            ontology.tckEquipment().update(pk1, patch, "java17-update-" + pk1);
            TckEquipment updated = ontology.tckEquipment().getByPrimaryKey(pk1).orElseThrow();

            ontology.tckEquipment().upsert(TckEquipmentCreateInput.builder()
                    .equipId(pk1)
                    .equipName(created.equipName())
                    .status(TckEquipmentStatus.RUNNING)
                    .oeePct(89.0)
                    .build());

            BatchWriteResult<TckEquipment> atomicBatch = ontology.tckEquipment().batchUpsert(
                    Arrays.asList(
                            TckEquipmentCreateInput.builder()
                                    .equipId(pk2)
                                    .equipName("Java 17 批量设备 W2")
                                    .status(TckEquipmentStatus.RUNNING)
                                    .oeePct(87.0)
                                    .build(),
                            TckEquipmentCreateInput.builder()
                                    .equipId(pk3)
                                    .equipName("Java 17 批量设备 W3")
                                    .status(TckEquipmentStatus.IDLE)
                                    .oeePct(78.5)
                                    .build()),
                    true);

            // Atomic batch rollback proof: valid item 0 + duplicate PK EQ-001 -> must fail AND roll back item 0
            boolean atomicRollbackFailed = false;
            try {
                ontology.tckEquipment().batchWrite(
                        BatchWriteRequest.builder()
                                .mode(BatchWriteMode.CREATE)
                                .atomic(true)
                                .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(
                                        pkAtom,
                                        TckEquipmentCreateInput.builder()
                                                .equipId(pkAtom)
                                                .equipName("Java 17 Atomic Rollback Probe")
                                                .status(TckEquipmentStatus.RUNNING)
                                                .oeePct(85.0)
                                                .build()))
                                .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(
                                        "EQ-001",
                                        TckEquipmentCreateInput.builder()
                                                .equipId("EQ-001")
                                                .equipName("Duplicate EQ-001 Triggers Rollback")
                                                .status(TckEquipmentStatus.RUNNING)
                                                .oeePct(80.0)
                                                .build()))
                                .build());
            } catch (LoambaseException ex) {
                atomicRollbackFailed = ex.getStatusCode() == 409 || ex.getStatusCode() == 400;
            }
            long atomCountAfterRollback = ontology.tckEquipment().query()
                    .where(TckEquipment.EQUIP_ID.eq(pkAtom))
                    .limit(5)
                    .fetchPage()
                    .getRecords()
                    .size();

            Map<String, Object> invalidItem = new LinkedHashMap<>();
            invalidItem.put(TckEquipment.FIELD_EQUIP_ID, pkBad);
            invalidItem.put(TckEquipment.FIELD_EQUIP_NAME, "Java 17 越界设备 W5");
            invalidItem.put(TckEquipment.FIELD_OEE_PCT, 150.0);
            BatchWriteResult<TckEquipment> partialBatch = ontology.tckEquipment().batchWrite(
                    BatchWriteRequest.builder()
                            .mode(BatchWriteMode.UPSERT)
                            .atomic(false)
                            .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(
                                    pk4,
                                    TckEquipmentCreateInput.builder()
                                            .equipId(pk4)
                                            .equipName("Java 17 局部成功设备 W4")
                                            .status(TckEquipmentStatus.RUNNING)
                                            .oeePct(84.5)
                                            .build()))
                            .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(pkBad, invalidItem))
                            .build());

            // Create real target work order before link -> traverse -> unlink -> delete
            ontology.tckWorkOrder().create(TckWorkOrderCreateInput.builder()
                    .woId(woPk)
                    .equipId(pk1)
                    .severity(TckWorkOrderSeverity.HIGH)
                    .estimatedCost(new BigDecimal("1200.00"))
                    .plannedDurationMin(60.0)
                    .assigneeEmail("ops@example.com")
                    .build());
            ontology.tckEquipment().linkEquipmentWorkOrders(pk1, woPk);
            PageResult<TckWorkOrder> linkedOrders = ontology.tckEquipment().traverseEquipmentWorkOrders(pk1);
            ontology.tckEquipment().unlinkEquipmentWorkOrders(pk1, woPk);
            ontology.tckWorkOrder().delete(woPk);
            PageResult<TckWorkOrder> afterUnlinkOrders = ontology.tckEquipment().traverseEquipmentWorkOrders(pk1);

            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("createdEquipId", created.equipId());
            summary.put("dupPkStatus", dupPkStatus);
            summary.put("vtViolationStatus", vtViolationStatus);
            summary.put("updatedStatus", updated.status());
            summary.put("updatedOeePct", updated.oeePct());
            summary.put("preservedEquipName", updated.equipName());
            summary.put("atomicSucceeded", atomicBatch.getSucceededCount());
            summary.put("atomicRollbackFailed", atomicRollbackFailed);
            summary.put("atomicRollbackClean", atomCountAfterRollback == 0L);
            summary.put("partialSucceeded", partialBatch.getSucceededCount());
            summary.put("partialFailed", partialBatch.getFailedCount());
            summary.put("linkedCount", linkedOrders.getRecords().size());
            summary.put("linkedWoId", linkedOrders.getRecords().isEmpty() ? null : linkedOrders.getRecords().get(0).woId());
            summary.put("afterUnlinkCount", afterUnlinkOrders.getRecords().size());
            return summary;
        } finally {
            try { ontology.tckWorkOrder().delete(woPk); } catch (RuntimeException ignored) {}
            try { ontology.tckEquipment().batchDelete(Arrays.asList(pk2, pk3, pk4, pkAtom), true); } catch (RuntimeException ignored) {}
            try { ontology.tckEquipment().delete(pk1); } catch (RuntimeException ignored) {}
        }
    }
    // #endregion java-write-crud-batch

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

    // #region java-action-plan-media
    public ActionResult batchMarkEquipmentStatus(List<String> equipIds, String targetStatus, String idempotencyKey) {
        return ontology.tckEquipment().executeBatchMarkStatus(
                equipIds,
                new TckEquipmentBatchMarkStatusInput(targetStatus),
                idempotencyKey);
    }

    public ActionStagePlanResult stageAndCommitPlan(String idempotencyKey) {
        ActionStagePlanRequest planReq = ActionStagePlanRequest.builder()
                .planName("java17-preventive-plan")
                .idempotencyKey(idempotencyKey)
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("dispatch_maintenance")
                        .primaryKeyValue("EQ-002")
                        .input(new TckEquipmentDispatchMaintenanceInput("MEDIUM", "ActionPlan commit step", new BigDecimal("3000.00")))
                        .build())
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("batch_mark_status")
                        .primaryKeyValues(Arrays.asList("EQ-001", "EQ-002"))
                        .input(new TckEquipmentBatchMarkStatusInput("IDLE"))
                        .build())
                .build();
        ActionStagePlanResult staged = ontology.actions().stagePlan(planReq);
        return ontology.actions().commitPlan(staged.getStageId());
    }

    public ActionStagePlanResult stageAndRollbackPlan(String idempotencyKey) {
        ActionStagePlanRequest planReq = ActionStagePlanRequest.builder()
                .planName("java17-rollback-plan")
                .idempotencyKey(idempotencyKey)
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("dispatch_maintenance")
                        .primaryKeyValue("EQ-002")
                        .input(new TckEquipmentDispatchMaintenanceInput("LOW", "ActionPlan rollback step", new BigDecimal("1500.00")))
                        .build())
                .build();
        ActionStagePlanResult staged = ontology.actions().stagePlan(planReq);
        return ontology.actions().rollbackPlan(staged.getStageId(), "demo rollback");
    }

    public Map<String, Object> evaluateTier2GovernanceAndMedia(String equipId, String runTag) {
        Map<String, Object> dmnReq = new LinkedHashMap<>();
        dmnReq.put("objectId", "EQ-001");
        dmnReq.put("evidenceOverrides", Collections.singletonMap("spindleTempC", 82.0));
        DecisionVerdict dmnVerdict = ontology.decision().evaluateVerdict("equip_overheat_guard", dmnReq);
        boolean canWrite = ontology.permissions().can("OBJECT", TckEquipment.OBJECT_NAME, "WRITE");
        Map<String, Object> uploaded = ontology.media().upload(
                TckEquipment.OBJECT_NAME,
                equipId,
                TckEquipment.FIELD_MANUAL_DOC,
                "java17-check-" + runTag + ".txt",
                ("Java17 media check " + runTag).getBytes(StandardCharsets.UTF_8),
                "text/plain",
                "Java 17 quickstart check");
        String bindingId = uploaded.get("bindingId") != null ? String.valueOf(uploaded.get("bindingId")) : null;
        if (bindingId != null && !bindingId.isEmpty()) {
            ontology.media().unbind(TckEquipment.OBJECT_NAME, equipId, bindingId);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("dmnVerdict", dmnVerdict.getVerdict());
        out.put("dmnStatus", dmnVerdict.getStatus());
        out.put("dmnGateTriggered", dmnVerdict.isGateTriggered());
        out.put("canWriteEquipment", canWrite);
        out.put("uploadedAssetId", uploaded.get("assetId"));
        out.put("uploadedBindingId", bindingId);
        return out;
    }
    // #endregion java-action-plan-media
}
