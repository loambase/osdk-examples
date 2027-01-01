package com.loambase.examples.boot2;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.loambase.examples.boot2.ErpOntologyBridgeService.AssetStatusAgg;
import com.loambase.examples.boot2.generated.OntologyClient;
import com.loambase.examples.boot2.generated.enums.TckEquipmentStatus;
import com.loambase.examples.boot2.generated.enums.TckWorkOrderSeverity;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.boot2.generated.models.TckEquipment;
import com.loambase.examples.boot2.generated.models.TckEquipmentCreateInput;
import com.loambase.examples.boot2.generated.models.TckWorkOrder;
import com.loambase.examples.boot2.generated.valuetypes.ValueTypes;
import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.action.ActionRequest;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.action.ActionStagePlanResult;
import com.loambase.osdk.runtime.auth.ServicePrincipalTokenProvider;
import com.loambase.osdk.runtime.error.LoambaseException;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.PageResult;
import com.loambase.osdk.runtime.timeseries.TimeSeriesResult;
import com.loambase.osdk.runtime.types.ValueTypeMeta;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class Boot2QuickstartIntegrationTest {

    @Autowired
    private LoambaseClient client;

    @Autowired
    private ErpOntologyBridgeService bridgeService;

    @Value("${loambase.osdk.base-url}")
    private String baseUrl;

    @Value("${loambase.osdk.workspace-id}")
    private String workspaceId;

    @Value("${loambase.osdk.tenant-id}")
    private String tenantId;

    @Test
    void runsAllTypedEnterpriseScenariosOnSpringBoot2AndJdk8Bytecode() {
        assertThat(client).isNotNull();
        String runTag = envOrDefault("LOAMBASE_RUN_TAG", Long.toString(System.currentTimeMillis(), 36));

        // 0. Verify all 17 generated ValueTypes (15 system + 2 custom)
        assertThat(ValueTypes.ALL).hasSize(17);
        ValueTypeMeta torqueMeta = ValueTypes.ALL.get(ValueTypes.MFG_TORQUE_NM);
        assertThat(torqueMeta).isNotNull();
        assertThat(torqueMeta.getUnit()).isEqualTo("N·m");
        assertThat(torqueMeta.getDimension()).isEqualTo("TORQUE");
        assertThat(torqueMeta.getPolarity()).isEqualTo("TARGET_BAND");
        assertThat(ValueTypes.ALL.get(ValueTypes.MFG_WORK_ORDER_SEVERITY).getPolarity()).isEqualTo("LOWER_IS_BETTER");
        assertThat(ValueTypes.ALL.get(ValueTypes.SYS_CURRENCY_CNY).getUnit()).isEqualTo("¥");
        assertThat(ValueTypes.ALL.get(ValueTypes.SYS_CURRENCY_USD).getUnit()).isEqualTo("$");

        // 1. Strongly-typed filtered query + ALL 16 PropertyTypes assertion on EQ-001 (JDK 8 POJO getters)
        PageResult<TckEquipment> page = bridgeService.queryHighOeeEquipment();
        assertThat(page.getTotal()).isEqualTo(1L);
        TckEquipment eq = page.getRecords().get(0);
        assertThat(eq.getEquipId()).isEqualTo("EQ-001");
        assertThat(eq.getEquipName()).isEqualTo("五轴龙门加工中心 A1");
        assertThat(eq.getStatus()).isEqualTo(TckEquipmentStatus.RUNNING);
        assertThat(eq.getStatus().getDisplayName()).isEqualTo("运行中");
        assertThat(eq.getHealthGrade()).isEqualTo("A");
        assertThat(eq.getNotesRich()).contains("主轴高精度校准完成");
        assertThat(eq.getLineNo()).isEqualTo(Integer.valueOf(1));
        assertThat(eq.getCycleCount()).isEqualTo(Long.valueOf(900719925474001L));
        assertThat(eq.getOeePct()).isEqualTo(Double.valueOf(88.5));
        assertThat(eq.getDefectRatePpm()).isEqualTo(Double.valueOf(120.5));
        assertThat(eq.getCycleTimeSec()).isEqualTo(Double.valueOf(42.5));
        assertThat(eq.getSpindleLengthMm()).isEqualTo(Double.valueOf(1250.0));
        assertThat(eq.getMachineMassKg()).isEqualTo(Double.valueOf(8450.5));
        assertThat(eq.getInstallLat()).isEqualTo(Double.valueOf(30.5928));
        assertThat(eq.getInstallLon()).isEqualTo(Double.valueOf(114.3055));
        assertThat(eq.getSpindleTorqueNm()).isEqualTo(Double.valueOf(385.2));
        assertThat(eq.getUnitCostCny()).isEqualByComparingTo(new BigDecimal("1250000.75"));
        assertThat(eq.getImportPriceUsd()).isEqualByComparingTo(new BigDecimal("173611.21"));
        assertThat(eq.getIsCritical()).isEqualTo(Boolean.TRUE);
        assertThat(eq.getCommissionedDate()).isEqualTo(LocalDate.parse("2024-03-15"));
        assertThat(eq.getLastHeartbeatAt()).isNotNull();
        assertThat(eq.getLastHeartbeatAt().toString()).startsWith("2026-12-30");
        assertThat(eq.getTags()).contains("bottleneck", "cnc-5axis");
        assertThat(eq.getSpecPayload()).containsEntry("vendor", "Shenyang-CNC");
        assertThat(eq.getLocationPoint()).containsEntry("type", "Point");
        assertThat(eq.getSafetyZone()).containsEntry("type", "Polygon");
        assertThat(eq.getOwnerPhone()).startsWith("138").endsWith("8001");
        assertThat(eq.getOwnerEmail()).contains("@example.com");
        assertThat(eq.getOperatorIdCard()).startsWith("4201").endsWith("1234");
        assertThat(eq.getTwinPortalUrl()).isEqualTo("https://twin.example.com/equip/EQ-001");

        // MEDIA_REF + MEDIA_LIST verification via governed Media API (works on both live MinIO & mock)
        List<Map<String, Object>> boundMedia = bridgeService.listEquipmentMedia("EQ-001");
        assertThat(boundMedia).isNotEmpty();
        boolean hasManualBinding = false;
        int photoBindings = 0;
        for (Map<String, Object> m : boundMedia) {
            Object prop = m.get("propertyApiName");
            if (TckEquipment.FIELD_MANUAL_DOC.equals(prop)) {
                hasManualBinding = true;
            } else if (TckEquipment.FIELD_INSPECTION_PHOTOS.equals(prop)) {
                photoBindings++;
            }
        }
        assertThat(hasManualBinding || (eq.getManualDoc() != null && !eq.getManualDoc().isEmpty())).isTrue();
        assertThat(photoBindings >= 2 || (eq.getInspectionPhotos() != null && eq.getInspectionPhotos().size() >= 2)).isTrue();

        // Extended operators: ilike + ARRAY contains + geoBbox + tsHasData + tsAggCompare
        PageResult<TckEquipment> extPage = bridgeService.queryByExtendedOperators();
        assertThat(extPage.getTotal()).isEqualTo(1L);
        assertThat(extPage.getRecords().get(0).getEquipId()).isEqualTo("EQ-001");

        // 2. Strongly-typed Link traversal -> TckWorkOrder (custom enum + duration_min)
        PageResult<TckWorkOrder> orders = bridgeService.traverseWorkOrders("EQ-001");
        assertThat(orders.getRecords()).isNotEmpty();
        TckWorkOrder wo = orders.getRecords().get(0);
        assertThat(wo.getWoId()).isEqualTo("WO-1001");
        assertThat(wo.getSeverity()).isEqualTo(TckWorkOrderSeverity.HIGH);
        assertThat(wo.getSeverity().getDisplayName()).isEqualTo("高");
        assertThat(wo.getEstimatedCost()).isEqualByComparingTo(new BigDecimal("4800.50"));
        assertThat(wo.getPlannedDurationMin()).isEqualTo(Double.valueOf(90.0));
        assertThat(wo.getAssigneeEmail()).contains("@example.com");

        // 3. Strongly-typed Aggregate -> AssetStatusAgg & Derived metric
        PageResult<AssetStatusAgg> agg = bridgeService.aggregateAssetValueByStatus();
        assertThat(agg.getRecords()).hasSize(2);
        assertThat(agg.getRecords().get(0).getTotalAssetValue()).isNotNull();

        MetricResult metric = bridgeService.evaluateAvgOee();
        assertThat(metric.getDecimalValue()).isEqualByComparingTo(new BigDecimal("74.85"));

        // 4. Time-Series typed point values (with startTime/endTime) & Strongly-typed Hosted Function
        TimeSeriesResult ts = bridgeService.querySpindleTemperature("EQ-001");
        assertThat(ts.getSeries()).hasSize(1);
        assertThat(ts.getSeries().get(0).getPoints()).hasSize(3);
        assertThat(ts.getSeries().get(0).getPoints().get(0).getDoubleValue()).isEqualTo(48.2);

        CalcEquipmentRiskScoreOutput risk = bridgeService.computeRiskScore("EQ-001");
        assertThat(risk.getLevel()).isEqualTo("HIGH");
        assertThat(risk.getRiskScore()).isGreaterThanOrEqualTo(0.8);

        // 4b. Lazy iterate(1), searchAround, verifySchema() & RemoteFunctionDispatcher HMAC verification
        Map<String, Object> dxSummary = bridgeService.verifyDxIterateSearchAroundSchemaAndRemote();
        assertThat(dxSummary.get("iteratedCount")).isEqualTo(Integer.valueOf(2));
        assertThat(dxSummary.get("searchAroundTotal")).isEqualTo(Long.valueOf(1L));
        assertThat(dxSummary.get("searchAroundWoId")).isEqualTo("WO-1001");
        assertThat(dxSummary.get("schemaMatched")).isEqualTo(Boolean.TRUE);
        assertThat(String.valueOf(dxSummary.get("remoteDispatchJson"))).contains("\"success\":true", "\"level\":\"HIGH\"");
        assertThat(dxSummary.get("remoteBadSigStatus")).isEqualTo(Integer.valueOf(401));

        // 5. Direct CRUD, Duplicate PK (409), ValueType (400), Sparse Patch, Atomic Rollback, Partial Batch, Link/Unlink & Guards
        Map<String, Object> writeSummary = bridgeService.runGovernedWriteLifecycle("EQ-J8-W", runTag);
        assertThat(writeSummary.get("createdEquipId")).isEqualTo("EQ-J8-W1-" + runTag);
        assertThat(writeSummary.get("dupPkStatus")).isEqualTo(Integer.valueOf(409));
        assertThat(writeSummary.get("vtViolationStatus")).isEqualTo(Integer.valueOf(400));
        assertThat(writeSummary.get("updatedStatus")).isEqualTo(TckEquipmentStatus.IDLE);
        assertThat(writeSummary.get("updatedOeePct")).isEqualTo(Double.valueOf(84.0));
        assertThat(writeSummary.get("preservedEquipName")).isEqualTo("Java 8 写回测试设备 W1");
        assertThat(writeSummary.get("atomicSucceeded")).isEqualTo(Integer.valueOf(2));
        assertThat(writeSummary.get("atomicRollbackFailed")).isEqualTo(Boolean.TRUE);
        assertThat(writeSummary.get("atomicRollbackClean")).isEqualTo(Boolean.TRUE);
        assertThat(writeSummary.get("partialSucceeded")).isEqualTo(Integer.valueOf(1));
        assertThat(writeSummary.get("partialFailed")).isEqualTo(Integer.valueOf(1));
        assertThat(writeSummary.get("linkedCount")).isEqualTo(Integer.valueOf(1));
        assertThat(writeSummary.get("linkedWoId")).isEqualTo("WO-J8-W1-" + runTag);
        assertThat(writeSummary.get("afterUnlinkCount")).isEqualTo(Integer.valueOf(0));

        Map<String, Object> readOnlyRaw = new LinkedHashMap<String, Object>();
        readOnlyRaw.put(TckEquipment.FIELD_EQUIP_ID, "EQ-J8-RO-" + runTag);
        readOnlyRaw.put(TckEquipment.FIELD_EQUIP_NAME, "Readonly Guard");
        readOnlyRaw.put(TckEquipment.FIELD_HEALTH_GRADE, "A");
        assertThatThrownBy(() -> client.objectSet(TckEquipment.OBJECT_NAME, TckEquipment.class).create(readOnlyRaw))
                .isInstanceOf(LoambaseException.class)
                .satisfies(err -> assertThat(((LoambaseException) err).getStatusCode()).isEqualTo(400));

        OntologyClient memberWriteOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token"))
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build());
        assertThatThrownBy(() -> memberWriteOntology.tckEquipment().create(
                TckEquipmentCreateInput.builder().equipId("EQ-J8-DENY-" + runTag).equipName("Denied").build()))
                .isInstanceOf(LoambaseException.class)
                .satisfies(err -> assertThat(((LoambaseException) err).isForbidden()).isTrue());

        // 6. Action 2PC, MULTI_INSTANCE Action, ActionPlan, Tier 2 Governance/Media & Idempotency 409 conflict guard
        try {
            String execIdemKey = "boot2-exec-" + runTag;
            ActionResult exec = bridgeService.dispatchMaintenance(
                    "EQ-002", "HIGH", "Boot 2.7 typed dispatch", execIdemKey);
            assertThat(exec.isSuccess()).isTrue();
            assertThat(exec.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");
            assertThat(exec.getRunId()).isNotBlank();
            ActionResult runStatus = client.actions().getRunStatus(exec.getRunId());
            assertThat(runStatus.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");

            // 409 Idempotency-Key conflict: same key with different payload must throw 409 on both live & mock
            ActionRequest conflictReq = ActionRequest.builder()
                    .primaryKeyValue("EQ-002")
                    .param("priority", "LOW")
                    .param("reason", "Conflicting payload reusing boot2 idempotency key")
                    .param("budget_limit_cny", new BigDecimal("1000.00"))
                    .idempotencyKey(execIdemKey)
                    .build();
            assertThatThrownBy(() -> client.actions().execute(TckEquipment.OBJECT_NAME, "dispatch_maintenance", conflictReq))
                    .isInstanceOf(LoambaseException.class)
                    .satisfies(err -> assertThat(((LoambaseException) err).isConflict()).isTrue());

            ActionResult rolledBack = bridgeService.stageAndRollbackDemo("EQ-002", "boot2-2pc-rollback-" + runTag);
            assertThat(rolledBack.getStatus()).isEqualTo("ROLLED_BACK");

            ActionResult batchAction = bridgeService.batchMarkEquipmentStatus(
                    Arrays.asList("EQ-001", "EQ-002"), "IDLE", "boot2-batch-" + runTag);
            assertThat(batchAction.isSuccess()).isTrue();
            assertThat(batchAction.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");
            bridgeService.restoreBaselineEquipment();

            ActionStagePlanResult committedPlan = bridgeService.stageAndCommitPlan("boot2-plan-commit-" + runTag);
            assertThat(committedPlan.isCommitted()).isTrue();
            bridgeService.restoreBaselineEquipment();

            ActionStagePlanResult rolledBackPlan = bridgeService.stageAndRollbackPlan("boot2-plan-rb-" + runTag);
            assertThat(rolledBackPlan.isRolledBack()).isTrue();
        } finally {
            bridgeService.restoreBaselineEquipment();
        }

        // Upload & unbind temp media on EQ-002 so EQ-001's seeded manual_doc binding remains untouched
        Map<String, Object> tier2 = bridgeService.evaluateTier2GovernanceAndMedia("EQ-002", runTag);
        assertThat(
                "BLOCK".equals(tier2.get("dmnVerdict"))
                        || "GATE_SHORT_CIRCUIT".equals(tier2.get("dmnStatus"))
                        || Boolean.TRUE.equals(tier2.get("dmnGateTriggered"))).isTrue();
        assertThat(tier2.get("canWriteEquipment")).isEqualTo(Boolean.TRUE);
        assertThat(String.valueOf(tier2.get("uploadedAssetId"))).isNotBlank();

        // 7. Service Principal OAuth2 + 3 PII CLS masked fields + 403 cross-tenant isolation
        ServicePrincipalTokenProvider spProvider = ServicePrincipalTokenProvider.builder()
                .tokenEndpoint(envOrDefault("LOAMBASE_TOKEN_URL", baseUrl + "/api/v1/iam/oauth/token"))
                .clientId(envOrDefault("LOAMBASE_CLIENT_ID", "erp-boot2-service"))
                .clientSecret(envOrDefault("LOAMBASE_CLIENT_SECRET", "demo-secret"))
                .tenantId(tenantId)
                .formEncoded(true)
                .build();
        OntologyClient spOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .tokenProvider(spProvider)
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build());
        assertThat(spOntology.tckEquipment().query().limit(5).fetchPage().getRecords()).isNotEmpty();

        OntologyClient memberOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token"))
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build());
        PageResult<TckEquipment> maskedPage = memberOntology.tckEquipment().query().limit(5).fetchPage();
        assertThat(maskedPage.getTotal()).isEqualTo(1L);
        assertThat(maskedPage.getRecords()).hasSize(1);
        TckEquipment maskedEq = maskedPage.getRecords().get(0);
        assertThat(maskedEq.getEquipId()).isEqualTo("EQ-001");
        assertThat(maskedEq.getStatus()).isEqualTo(TckEquipmentStatus.RUNNING);
        assertThat(maskedPage.isMasked(TckEquipment.FIELD_OWNER_PHONE)).isTrue();
        assertThat(maskedPage.isMasked(TckEquipment.FIELD_OWNER_EMAIL)).isTrue();
        assertThat(maskedPage.isMasked(TckEquipment.FIELD_OPERATOR_ID_CARD)).isTrue();
        String safePhone = maskedPage.formatField(maskedEq.getOwnerPhone(), TckEquipment.FIELD_OWNER_PHONE);
        String safeEmail = maskedPage.formatField(maskedEq.getOwnerEmail(), TckEquipment.FIELD_OWNER_EMAIL);
        String safeIdCard = maskedPage.formatField(maskedEq.getOperatorIdCard(), TckEquipment.FIELD_OPERATOR_ID_CARD);
        assertThat(safePhone).isNotBlank().isNotEqualTo("13800138001").doesNotContain("NaN");
        assertThat(safeEmail).isNotBlank().isNotEqualTo("lead.a1@example.com").doesNotContain("NaN");
        assertThat(safeIdCard).isNotBlank().isNotEqualTo("420106199001011234").doesNotContain("NaN");

        // Verify spotless baseline after cleanup
        assertThat(client.objectSet(TckEquipment.OBJECT_NAME, TckEquipment.class).count()).isEqualTo(2L);

        OntologyClient tenantBOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(envOrDefault("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token"))
                .workspaceId(workspaceId)
                .tenantId(envOrDefault("LOAMBASE_TENANT_B_ID", "tenant-2"))
                .build());
        assertThatThrownBy(() -> tenantBOntology.tckEquipment().query().limit(5).fetchPage())
                .isInstanceOf(LoambaseException.class)
                .satisfies(err -> assertThat(((LoambaseException) err).isForbidden()).isTrue());
    }

    private static String envOrDefault(String name, String fallback) {
        String val = System.getenv(name);
        return (val == null || val.trim().isEmpty()) ? fallback : val.trim();
    }
}
