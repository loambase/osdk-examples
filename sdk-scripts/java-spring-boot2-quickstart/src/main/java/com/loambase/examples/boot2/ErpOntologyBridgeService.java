package com.loambase.examples.boot2;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.loambase.examples.boot2.generated.OntologyClient;
import com.loambase.examples.boot2.generated.actions.TckEquipmentBatchMarkStatusInput;
import com.loambase.examples.boot2.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.examples.boot2.generated.enums.TckEquipmentStatus;
import com.loambase.examples.boot2.generated.enums.TckWorkOrderSeverity;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreParams;
import com.loambase.examples.boot2.generated.models.TckEquipment;
import com.loambase.examples.boot2.generated.models.TckEquipmentCreateInput;
import com.loambase.examples.boot2.generated.models.TckEquipmentPatch;
import com.loambase.examples.boot2.generated.models.TckWorkOrder;
import com.loambase.examples.boot2.generated.models.TckWorkOrderCreateInput;
import com.loambase.examples.boot2.generated.repositories.TckEquipmentRef;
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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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

    public static final class RemoteRiskScoringHandler {
        @LoambaseFunction(apiName = "calc_equipment_risk_score")
        public CalcEquipmentRiskScoreOutput score(CalcEquipmentRiskScoreParams params, RemoteFunctionContext ctx) {
            int hours = (params != null && params.getWindowHours() != null) ? params.getWindowHours().intValue() : 24;
            double score = hours >= 24 ? 0.91 : 0.45;
            return CalcEquipmentRiskScoreOutput.builder()
                    .riskScore(Double.valueOf(score))
                    .level("HIGH")
                    .build();
        }
    }

    private final OntologyClient ontology;

    public ErpOntologyBridgeService(LoambaseClient client) {
        this.ontology = new OntologyClient(client);
    }

    public PageResult<TckEquipment> queryHighOeeEquipment() {
        return ontology.tckEquipment().query()
                .where(FilterExpr.and(
                        TckEquipment.STATUS.eq(TckEquipmentStatus.RUNNING),
                        TckEquipment.OEE_PCT.gte(Double.valueOf(80.0))))
                .orderBy(TckEquipment.OEE_PCT.desc())
                .limit(20)
                .fetchPage();
    }

    public PageResult<TckEquipment> queryByExtendedOperators() {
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

    public MetricResult evaluateAvgOee() {
        return ontology.tckEquipment().evaluateAvgOeePct();
    }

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
        return eq.calcEquipmentRiskScore(
                CalcEquipmentRiskScoreParams.builder()
                        .windowHours(Integer.valueOf(24))
                        .build());
    }

    public Map<String, Object> verifyDxIterateSearchAroundSchemaAndRemote() {
        List<TckEquipment> iterated = new ArrayList<TckEquipment>();
        for (TckEquipment item : ontology.tckEquipment().query().iterate(1)) {
            iterated.add(item);
        }

        PageResult<TckWorkOrder> highOrders = ontology.tckEquipment()
                .searchAroundEquipmentWorkOrders(
                        ontology.tckEquipment().query().where(TckEquipment.STATUS.eq(TckEquipmentStatus.RUNNING)))
                .where(TckWorkOrder.SEVERITY.eq(TckWorkOrderSeverity.HIGH))
                .fetchPage();

        SchemaVerificationResult sv = ontology.verifySchema();

        Clock fixedClock = Clock.fixed(Instant.ofEpochSecond(1735689600L), ZoneOffset.UTC);
        RemoteFunctionVerifier verifier = new RemoteFunctionVerifier("boot2-hmac-secret", 300L, fixedClock);
        RemoteFunctionDispatcher dispatcher = RemoteFunctionDispatcher.builder()
                .verifier(verifier)
                .build()
                .registerBean(new RemoteRiskScoringHandler());

        String reqBody = "{\"input\":{\"windowHours\":24},\"objectName\":\"tck_equipment\",\"primaryKey\":\"EQ-001\"}";
        String ts = "1735689600";
        Map<String, String> validHeaders = new LinkedHashMap<String, String>();
        validHeaders.put(RemoteFunctionVerifier.HEADER_TIMESTAMP, ts);
        validHeaders.put(RemoteFunctionVerifier.HEADER_SIGNATURE, verifier.sign(ts, reqBody));
        String dispatchJson = dispatcher.dispatch("calc_equipment_risk_score", validHeaders, reqBody);

        Map<String, String> badHeaders = new LinkedHashMap<String, String>(validHeaders);
        badHeaders.put(RemoteFunctionVerifier.HEADER_SIGNATURE, "sha256=0000");
        int badSigStatus = 0;
        try {
            dispatcher.dispatch("calc_equipment_risk_score", badHeaders, reqBody);
        } catch (LoambaseException ex) {
            badSigStatus = ex.getStatusCode();
        }

        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("iteratedCount", Integer.valueOf(iterated.size()));
        out.put("searchAroundTotal", Long.valueOf(highOrders.getTotal()));
        out.put("searchAroundWoId", highOrders.getRecords().isEmpty() ? null : highOrders.getRecords().get(0).getWoId());
        out.put("schemaMatched", Boolean.valueOf(sv.isMatched()));
        out.put("remoteDispatchJson", dispatchJson);
        out.put("remoteBadSigStatus", Integer.valueOf(badSigStatus));
        return out;
    }

    public Map<String, Object> runGovernedWriteLifecycle(String prefix, String runTag) {
        String pk1 = prefix + "1-" + runTag;
        String pk2 = prefix + "2-" + runTag;
        String pk3 = prefix + "3-" + runTag;
        String pk4 = prefix + "4-" + runTag;
        String pkBad = prefix + "5-" + runTag;
        String pkAtom = prefix + "ATOM-" + runTag;
        String woPk = "WO-" + prefix.replace("EQ-", "") + "1-" + runTag;

        Map<String, Object> specPayload = new LinkedHashMap<String, Object>();
        specPayload.put("powerKw", Double.valueOf(30.5));
        specPayload.put("vendor", "OSDK-Java8-Test");

        Map<String, Object> locPoint = new LinkedHashMap<String, Object>();
        locPoint.put("type", "Point");
        locPoint.put("coordinates", Arrays.asList(Double.valueOf(114.306), Double.valueOf(30.593)));

        List<List<Double>> ring = Arrays.asList(
                Arrays.asList(Double.valueOf(114.30), Double.valueOf(30.59)),
                Arrays.asList(Double.valueOf(114.31), Double.valueOf(30.59)),
                Arrays.asList(Double.valueOf(114.31), Double.valueOf(30.60)),
                Arrays.asList(Double.valueOf(114.30), Double.valueOf(30.60)),
                Arrays.asList(Double.valueOf(114.30), Double.valueOf(30.59)));
        Map<String, Object> safetyZone = new LinkedHashMap<String, Object>();
        safetyZone.put("type", "Polygon");
        safetyZone.put("coordinates", Collections.singletonList(ring));

        try {
            TckEquipmentCreateInput createInput = TckEquipmentCreateInput.builder()
                    .equipId(pk1)
                    .equipName("Java 8 写回测试设备 W1")
                    .status(TckEquipmentStatus.RUNNING)
                    .lineNo(Integer.valueOf(3))
                    .oeePct(Double.valueOf(86.0))
                    .spindleTorqueNm(Double.valueOf(350.0))
                    .unitCostCny(new BigDecimal("950000.50"))
                    .isCritical(Boolean.TRUE)
                    .commissionedDate(LocalDate.parse("2025-06-01"))
                    .lastHeartbeatAt(Instant.parse("2026-06-15T10:00:00Z"))
                    .tags(Arrays.<Object>asList("java8-crud", "cnc-5axis"))
                    .specPayload(specPayload)
                    .locationPoint(locPoint)
                    .safetyZone(safetyZone)
                    .build();
            ontology.tckEquipment().create(createInput, "java8-create-" + pk1);
            TckEquipment created = ontology.tckEquipment().getByPrimaryKey(pk1)
                    .orElseThrow(() -> new IllegalStateException("Expected created record " + pk1));

            // Duplicate PK create must be rejected (409)
            int dupPkStatus = 0;
            try {
                ontology.tckEquipment().create(TckEquipmentCreateInput.builder()
                        .equipId("EQ-001")
                        .equipName("Duplicate PK Guard")
                        .build());
            } catch (LoambaseException ex) {
                dupPkStatus = ex.getStatusCode();
            }

            // ValueType constraint violation (oee_pct > 100) must be rejected (400)
            int vtViolationStatus = 0;
            try {
                ontology.tckEquipment().create(TckEquipmentCreateInput.builder()
                        .equipId(prefix + "VT-" + runTag)
                        .equipName("ValueType Guard")
                        .oeePct(Double.valueOf(150.0))
                        .build());
            } catch (LoambaseException ex) {
                vtViolationStatus = ex.getStatusCode();
            }

            TckEquipmentPatch patch = TckEquipmentPatch.builder()
                    .status(TckEquipmentStatus.IDLE)
                    .oeePct(Double.valueOf(84.0))
                    .build();
            ontology.tckEquipment().update(pk1, patch, "java8-update-" + pk1);
            TckEquipment updated = ontology.tckEquipment().getByPrimaryKey(pk1)
                    .orElseThrow(() -> new IllegalStateException("Expected updated record " + pk1));

            ontology.tckEquipment().upsert(TckEquipmentCreateInput.builder()
                    .equipId(pk1)
                    .equipName(created.getEquipName())
                    .status(TckEquipmentStatus.RUNNING)
                    .oeePct(Double.valueOf(89.0))
                    .build());

            BatchWriteResult<TckEquipment> atomicBatch = ontology.tckEquipment().batchUpsert(
                    Arrays.asList(
                            TckEquipmentCreateInput.builder()
                                    .equipId(pk2)
                                    .equipName("Java 8 批量设备 W2")
                                    .status(TckEquipmentStatus.RUNNING)
                                    .oeePct(Double.valueOf(87.0))
                                    .build(),
                            TckEquipmentCreateInput.builder()
                                    .equipId(pk3)
                                    .equipName("Java 8 批量设备 W3")
                                    .status(TckEquipmentStatus.IDLE)
                                    .oeePct(Double.valueOf(78.5))
                                    .build()),
                    true);

            // Atomic batch rollback check: item 0 valid + item 1 duplicate PK EQ-001 -> must fail AND roll back item 0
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
                                                .equipName("Java 8 Atomic Rollback Probe")
                                                .status(TckEquipmentStatus.RUNNING)
                                                .oeePct(Double.valueOf(85.0))
                                                .build()))
                                .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(
                                        "EQ-001",
                                        TckEquipmentCreateInput.builder()
                                                .equipId("EQ-001")
                                                .equipName("Duplicate EQ-001 Triggers Rollback")
                                                .status(TckEquipmentStatus.RUNNING)
                                                .oeePct(Double.valueOf(80.0))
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

            Map<String, Object> invalidItem = new LinkedHashMap<String, Object>();
            invalidItem.put(TckEquipment.FIELD_EQUIP_ID, pkBad);
            invalidItem.put(TckEquipment.FIELD_EQUIP_NAME, "Java 8 越界设备 W5");
            invalidItem.put(TckEquipment.FIELD_OEE_PCT, Double.valueOf(150.0));
            BatchWriteResult<TckEquipment> partialBatch = ontology.tckEquipment().batchWrite(
                    BatchWriteRequest.builder()
                            .mode(BatchWriteMode.UPSERT)
                            .atomic(false)
                            .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(
                                    pk4,
                                    TckEquipmentCreateInput.builder()
                                            .equipId(pk4)
                                            .equipName("Java 8 局部成功设备 W4")
                                            .status(TckEquipmentStatus.RUNNING)
                                            .oeePct(Double.valueOf(84.5))
                                            .build()))
                            .addItem(BatchWriteItem.ofPrimaryKeyAndProperties(pkBad, invalidItem))
                            .build());

            // Create real target work order before link -> traverse -> unlink -> delete
            ontology.tckWorkOrder().create(TckWorkOrderCreateInput.builder()
                    .woId(woPk)
                    .equipId(pk1)
                    .severity(TckWorkOrderSeverity.HIGH)
                    .estimatedCost(new BigDecimal("1200.00"))
                    .plannedDurationMin(Double.valueOf(60.0))
                    .assigneeEmail("ops@example.com")
                    .build());
            ontology.tckEquipment().linkEquipmentWorkOrders(pk1, woPk);
            PageResult<TckWorkOrder> linkedOrders = ontology.tckEquipment().traverseEquipmentWorkOrders(pk1);
            ontology.tckEquipment().unlinkEquipmentWorkOrders(pk1, woPk);
            ontology.tckWorkOrder().delete(woPk);
            PageResult<TckWorkOrder> afterUnlinkOrders = ontology.tckEquipment().traverseEquipmentWorkOrders(pk1);

            Map<String, Object> summary = new LinkedHashMap<String, Object>();
            summary.put("createdEquipId", created.getEquipId());
            summary.put("dupPkStatus", Integer.valueOf(dupPkStatus));
            summary.put("vtViolationStatus", Integer.valueOf(vtViolationStatus));
            summary.put("updatedStatus", updated.getStatus());
            summary.put("updatedOeePct", updated.getOeePct());
            summary.put("preservedEquipName", updated.getEquipName());
            summary.put("atomicSucceeded", Integer.valueOf(atomicBatch.getSucceededCount()));
            summary.put("atomicRollbackFailed", Boolean.valueOf(atomicRollbackFailed));
            summary.put("atomicRollbackClean", Boolean.valueOf(atomCountAfterRollback == 0L));
            summary.put("partialSucceeded", Integer.valueOf(partialBatch.getSucceededCount()));
            summary.put("partialFailed", Integer.valueOf(partialBatch.getFailedCount()));
            summary.put("linkedCount", Integer.valueOf(linkedOrders.getRecords().size()));
            summary.put("linkedWoId", linkedOrders.getRecords().isEmpty() ? null : linkedOrders.getRecords().get(0).getWoId());
            summary.put("afterUnlinkCount", Integer.valueOf(afterUnlinkOrders.getRecords().size()));
            return summary;
        } finally {
            try { ontology.tckWorkOrder().delete(woPk); } catch (RuntimeException ignored) {}
            try { ontology.tckEquipment().batchDelete(Arrays.asList(pk2, pk3, pk4, pkAtom), true); } catch (RuntimeException ignored) {}
            try { ontology.tckEquipment().delete(pk1); } catch (RuntimeException ignored) {}
        }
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

    public ActionResult stageAndRollbackDemo(String equipId, String idempotencyKey) {
        TckEquipmentDispatchMaintenanceInput input = TckEquipmentDispatchMaintenanceInput.builder()
                .priority("MEDIUM")
                .reason("Boot 2.7 2PC rollback check")
                .budgetLimitCny(new BigDecimal("5000.00"))
                .build();
        ActionResult staged = ontology.tckEquipment().stageDispatchMaintenance(equipId, input, idempotencyKey);
        return ontology.actions().rollback(staged.getRunId());
    }

    public ActionResult batchMarkEquipmentStatus(List<String> equipIds, String targetStatus, String idempotencyKey) {
        TckEquipmentBatchMarkStatusInput input = TckEquipmentBatchMarkStatusInput.builder()
                .targetStatus(targetStatus)
                .build();
        return ontology.tckEquipment().executeBatchMarkStatus(equipIds, input, idempotencyKey);
    }

    public ActionStagePlanResult stageAndCommitPlan(String idempotencyKey) {
        ActionStagePlanRequest req = ActionStagePlanRequest.builder()
                .planName("java8-preventive-plan")
                .idempotencyKey(idempotencyKey)
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("dispatch_maintenance")
                        .primaryKeyValue("EQ-002")
                        .input(TckEquipmentDispatchMaintenanceInput.builder()
                                .priority("MEDIUM")
                                .reason("Boot 2.7 ActionPlan commit step")
                                .budgetLimitCny(new BigDecimal("3000.00"))
                                .build())
                        .build())
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("batch_mark_status")
                        .primaryKeyValues(Arrays.asList("EQ-001", "EQ-002"))
                        .input(TckEquipmentBatchMarkStatusInput.builder().targetStatus("IDLE").build())
                        .build())
                .build();
        ActionStagePlanResult staged = ontology.actions().stagePlan(req);
        return ontology.actions().commitPlan(staged.getStageId());
    }

    public ActionStagePlanResult stageAndRollbackPlan(String idempotencyKey) {
        ActionStagePlanRequest req = ActionStagePlanRequest.builder()
                .planName("java8-rollback-plan")
                .idempotencyKey(idempotencyKey)
                .addAction(ActionStagePlanItem.builder()
                        .objectName(TckEquipment.OBJECT_NAME)
                        .actionName("dispatch_maintenance")
                        .primaryKeyValue("EQ-002")
                        .input(TckEquipmentDispatchMaintenanceInput.builder()
                                .priority("LOW")
                                .reason("Boot 2.7 ActionPlan rollback step")
                                .budgetLimitCny(new BigDecimal("1500.00"))
                                .build())
                        .build())
                .build();
        ActionStagePlanResult staged = ontology.actions().stagePlan(req);
        return ontology.actions().rollbackPlan(staged.getStageId(), "demo rollback");
    }

    public Map<String, Object> evaluateTier2GovernanceAndMedia(String equipId, String runTag) {
        Map<String, Object> dmnReq = new LinkedHashMap<String, Object>();
        dmnReq.put("objectId", "EQ-001");
        dmnReq.put("evidenceOverrides", Collections.<String, Object>singletonMap("spindleTempC", Double.valueOf(82.0)));
        DecisionVerdict dmnVerdict = ontology.decision().evaluateVerdict("equip_overheat_guard", dmnReq);
        boolean canWrite = ontology.permissions().can("OBJECT", TckEquipment.OBJECT_NAME, "WRITE");
        Map<String, Object> uploaded = ontology.media().upload(
                TckEquipment.OBJECT_NAME,
                equipId,
                TckEquipment.FIELD_MANUAL_DOC,
                "java8-check-" + runTag + ".txt",
                ("Java8 media check " + runTag).getBytes(StandardCharsets.UTF_8),
                "text/plain",
                "Java 8 quickstart check");
        String bindingId = uploaded.get("bindingId") != null ? String.valueOf(uploaded.get("bindingId")) : null;
        if (bindingId != null && !bindingId.isEmpty()) {
            ontology.media().unbind(TckEquipment.OBJECT_NAME, equipId, bindingId);
        }

        Map<String, Object> out = new LinkedHashMap<String, Object>();
        out.put("dmnVerdict", dmnVerdict.getVerdict());
        out.put("dmnStatus", dmnVerdict.getStatus());
        out.put("dmnGateTriggered", Boolean.valueOf(dmnVerdict.isGateTriggered()));
        out.put("canWriteEquipment", Boolean.valueOf(canWrite));
        out.put("uploadedAssetId", uploaded.get("assetId"));
        out.put("uploadedBindingId", bindingId);
        return out;
    }
}
