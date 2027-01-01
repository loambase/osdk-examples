package com.loambase.examples;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.loambase.examples.EquipmentService.AssetStatusAgg;
import com.loambase.examples.generated.OntologyClient;
import com.loambase.examples.generated.enums.TckEquipmentStatus;
import com.loambase.examples.generated.enums.TckWorkOrderSeverity;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.generated.models.TckEquipment;
import com.loambase.examples.generated.models.TckEquipmentCreateInput;
import com.loambase.examples.generated.models.TckWorkOrder;
import com.loambase.examples.generated.valuetypes.ValueTypes;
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
class QuickstartIntegrationTest {

    @Autowired
    private LoambaseClient client;

    @Autowired
    private EquipmentService equipmentService;

    @Value("${loambase.osdk.base-url}")
    private String baseUrl;

    @Value("${loambase.osdk.workspace-id}")
    private String workspaceId;

    @Value("${loambase.osdk.tenant-id}")
    private String tenantId;

    @Test
    void runsEndToEndTypedQueryAggregateMetricActionAndMasking() {
        assertThat(client).isNotNull();
        String runTag = envOrDefault("LOAMBASE_RUN_TAG", Long.toString(System.currentTimeMillis(), 36));

        // 0. Assert ALL 17 generated ValueTypes (15 system + 2 custom)
        assertThat(ValueTypes.ALL).hasSize(17);
        ValueTypeMeta torqueMeta = ValueTypes.ALL.get(ValueTypes.MFG_TORQUE_NM);
        assertThat(torqueMeta).isNotNull();
        assertThat(torqueMeta.getUnit()).isEqualTo("N·m");
        assertThat(torqueMeta.getDimension()).isEqualTo("TORQUE");
        assertThat(torqueMeta.getPolarity()).isEqualTo("TARGET_BAND");
        assertThat(ValueTypes.ALL.get(ValueTypes.MFG_WORK_ORDER_SEVERITY).getPolarity()).isEqualTo("LOWER_IS_BETTER");
        assertThat(ValueTypes.ALL.get(ValueTypes.SYS_CURRENCY_CNY).getUnit()).isEqualTo("¥");
        assertThat(ValueTypes.ALL.get(ValueTypes.SYS_CURRENCY_USD).getUnit()).isEqualTo("$");

        // 1. Strongly-typed TckEquipment (JDK 17 record) query + ALL 16 PropertyTypes on EQ-001
        PageResult<TckEquipment> page = equipmentService.listRunningHighOee();
        assertThat(page.getTotal()).isEqualTo(1L);
        assertThat(page.getRecords()).hasSize(1);
        TckEquipment eq = page.getRecords().get(0);
        assertThat(eq.equipId()).isEqualTo("EQ-001");
        assertThat(eq.equipName()).isEqualTo("五轴龙门加工中心 A1");
        assertThat(eq.status()).isEqualTo(TckEquipmentStatus.RUNNING);
        assertThat(eq.status().getDisplayName()).isEqualTo("运行中");
        assertThat(eq.healthGrade()).isEqualTo("A");
        assertThat(eq.notesRich()).contains("主轴高精度校准完成");
        assertThat(eq.lineNo()).isEqualTo(1);
        assertThat(eq.cycleCount()).isEqualTo(900719925474001L);
        assertThat(eq.oeePct()).isEqualTo(88.5);
        assertThat(eq.defectRatePpm()).isEqualTo(120.5);
        assertThat(eq.cycleTimeSec()).isEqualTo(42.5);
        assertThat(eq.spindleLengthMm()).isEqualTo(1250.0);
        assertThat(eq.machineMassKg()).isEqualTo(8450.5);
        assertThat(eq.installLat()).isEqualTo(30.5928);
        assertThat(eq.installLon()).isEqualTo(114.3055);
        assertThat(eq.spindleTorqueNm()).isEqualTo(385.2);
        assertThat(eq.unitCostCny()).isEqualByComparingTo(new BigDecimal("1250000.75"));
        assertThat(eq.importPriceUsd()).isEqualByComparingTo(new BigDecimal("173611.21"));
        assertThat(eq.isCritical()).isTrue();
        assertThat(eq.commissionedDate()).isEqualTo(LocalDate.parse("2024-03-15"));
        assertThat(eq.lastHeartbeatAt()).isNotNull();
        assertThat(eq.lastHeartbeatAt().toString()).startsWith("2026-12-30");
        assertThat(eq.tags()).contains("bottleneck", "cnc-5axis");
        assertThat(eq.specPayload()).containsEntry("vendor", "Shenyang-CNC");
        assertThat(eq.locationPoint()).containsEntry("type", "Point");
        assertThat(eq.safetyZone()).containsEntry("type", "Polygon");
        assertThat(eq.ownerPhone()).startsWith("138").endsWith("8001");
        assertThat(eq.ownerEmail()).contains("@example.com");
        assertThat(eq.operatorIdCard()).startsWith("4201").endsWith("1234");
        assertThat(eq.twinPortalUrl()).isEqualTo("https://twin.example.com/equip/EQ-001");

        // MEDIA_REF + MEDIA_LIST verification via governed Media API
        List<Map<String, Object>> boundMedia = equipmentService.listEquipmentMedia("EQ-001");
        assertThat(boundMedia).isNotEmpty();
        boolean hasManualBinding = boundMedia.stream().anyMatch(m -> TckEquipment.FIELD_MANUAL_DOC.equals(m.get("propertyApiName")));
        long photoBindings = boundMedia.stream().filter(m -> TckEquipment.FIELD_INSPECTION_PHOTOS.equals(m.get("propertyApiName"))).count();
        assertThat(hasManualBinding || (eq.manualDoc() != null && !eq.manualDoc().isEmpty())).isTrue();
        assertThat(photoBindings >= 2L || (eq.inspectionPhotos() != null && eq.inspectionPhotos().size() >= 2)).isTrue();

        // Extended filter operators: ilike + ARRAY contains + geoBbox + tsHasData + tsAggCompare
        PageResult<TckEquipment> extPage = equipmentService.listByExtendedFilters();
        assertThat(extPage.getTotal()).isEqualTo(1L);
        assertThat(extPage.getRecords().get(0).equipId()).isEqualTo("EQ-001");

        // 2. Strongly-typed Link traversal -> TckWorkOrder, Time-Series typed points & Hosted Function
        PageResult<TckWorkOrder> orders = equipmentService.traverseWorkOrders("EQ-001");
        assertThat(orders.getRecords()).isNotEmpty();
        TckWorkOrder wo = orders.getRecords().get(0);
        assertThat(wo.woId()).isEqualTo("WO-1001");
        assertThat(wo.severity()).isEqualTo(TckWorkOrderSeverity.HIGH);
        assertThat(wo.severity().getDisplayName()).isEqualTo("高");
        assertThat(wo.estimatedCost()).isEqualByComparingTo(new BigDecimal("4800.50"));
        assertThat(wo.plannedDurationMin()).isEqualTo(90.0);
        assertThat(wo.assigneeEmail()).contains("@example.com");

        TimeSeriesResult ts = equipmentService.querySpindleTemperature("EQ-001");
        assertThat(ts.getSeries()).hasSize(1);
        assertThat(ts.getSeries().get(0).getPoints()).hasSize(3);
        assertThat(ts.getSeries().get(0).getPoints().get(0).getDoubleValue()).isEqualTo(48.2);

        CalcEquipmentRiskScoreOutput risk = equipmentService.computeRiskScore("EQ-001");
        assertThat(risk.level()).isEqualTo("HIGH");
        assertThat(risk.riskScore()).isGreaterThanOrEqualTo(0.8);

        // 2b. Lazy stream(1), searchAround, verifySchema() & RemoteFunctionDispatcher HMAC verification
        Map<String, Object> dxSummary = equipmentService.verifyDxStreamSearchAroundSchemaAndRemote();
        assertThat(dxSummary.get("streamedCount")).isEqualTo(2);
        assertThat(dxSummary.get("searchAroundTotal")).isEqualTo(1L);
        assertThat(dxSummary.get("searchAroundWoId")).isEqualTo("WO-1001");
        assertThat(dxSummary.get("schemaMatched")).isEqualTo(Boolean.TRUE);
        assertThat(String.valueOf(dxSummary.get("remoteDispatchJson"))).contains("\"success\":true", "\"level\":\"HIGH\"");
        assertThat(dxSummary.get("remoteBadSigStatus")).isEqualTo(401);

        // 3. Strongly-typed Aggregate -> AssetStatusAgg & Derived metric
        PageResult<AssetStatusAgg> agg = equipmentService.aggregateAssetValueByStatus();
        assertThat(agg.getRecords()).hasSize(2);
        assertThat(agg.getRecords().get(0).totalAssetValue()).isNotNull();

        MetricResult metric = equipmentService.evaluateAvgOeeMetric();
        assertThat(metric.getDecimalValue()).isEqualByComparingTo(new BigDecimal("74.85"));

        // 4. Direct CRUD, Duplicate PK (409), ValueType (400), Sparse Patch, Atomic Rollback, Partial Batch, Link/Unlink & Guards
        Map<String, Object> writeSummary = equipmentService.runGovernedWriteLifecycle("EQ-J17-W", runTag);
        assertThat(writeSummary.get("createdEquipId")).isEqualTo("EQ-J17-W1-" + runTag);
        assertThat(writeSummary.get("dupPkStatus")).isEqualTo(409);
        assertThat(writeSummary.get("vtViolationStatus")).isEqualTo(400);
        assertThat(writeSummary.get("updatedStatus")).isEqualTo(TckEquipmentStatus.IDLE);
        assertThat(writeSummary.get("updatedOeePct")).isEqualTo(84.0);
        assertThat(writeSummary.get("preservedEquipName")).isEqualTo("Java 17 写回测试设备 W1");
        assertThat(writeSummary.get("atomicSucceeded")).isEqualTo(2);
        assertThat(writeSummary.get("atomicRollbackFailed")).isEqualTo(Boolean.TRUE);
        assertThat(writeSummary.get("atomicRollbackClean")).isEqualTo(Boolean.TRUE);
        assertThat(writeSummary.get("partialSucceeded")).isEqualTo(1);
        assertThat(writeSummary.get("partialFailed")).isEqualTo(1);
        assertThat(writeSummary.get("linkedCount")).isEqualTo(1);
        assertThat(writeSummary.get("linkedWoId")).isEqualTo("WO-J17-W1-" + runTag);
        assertThat(writeSummary.get("afterUnlinkCount")).isEqualTo(0);

        Map<String, Object> readOnlyRaw = new LinkedHashMap<>();
        readOnlyRaw.put(TckEquipment.FIELD_EQUIP_ID, "EQ-J17-RO-" + runTag);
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
                TckEquipmentCreateInput.builder().equipId("EQ-J17-DENY-" + runTag).equipName("Denied").build()))
                .isInstanceOf(LoambaseException.class)
                .satisfies(err -> assertThat(((LoambaseException) err).isForbidden()).isTrue());

        // 5. Strongly-typed Action 2PC, Idempotency 409, MULTI_INSTANCE Action, ActionPlan & Tier 2 Governance/Media
        try {
            String execIdemKey = "spring-it-" + runTag;
            ActionResult exec = equipmentService.dispatchMaintenance(
                    "EQ-002", "HIGH", "Spring Boot 3 integration test", execIdemKey);
            assertThat(exec.isSuccess()).isTrue();
            assertThat(exec.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");
            assertThat(exec.getRunId()).isNotBlank();
            ActionResult runStatus = client.actions().getRunStatus(exec.getRunId());
            assertThat(runStatus.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");

            // 409 Idempotency-Key conflict: same key with different payload must throw 409 on both live & mock
            assertThatThrownBy(() -> client.actions().execute(
                    TckEquipment.OBJECT_NAME,
                    "dispatch_maintenance",
                    ActionRequest.builder()
                            .primaryKeyValue("EQ-002")
                            .param("priority", "LOW")
                            .param("reason", "Conflicting payload reusing spring-it idempotency key")
                            .param("budget_limit_cny", new BigDecimal("1000.00"))
                            .idempotencyKey(execIdemKey)
                            .build()))
                    .isInstanceOf(LoambaseException.class)
                    .satisfies(err -> assertThat(((LoambaseException) err).isConflict()).isTrue());

            ActionResult rolledBack = equipmentService.stageAndRollback("EQ-002", "spring-it-rb-" + runTag);
            assertThat(rolledBack.getStatus()).isEqualTo("ROLLED_BACK");

            ActionResult batchAction = equipmentService.batchMarkEquipmentStatus(
                    Arrays.asList("EQ-001", "EQ-002"), "IDLE", "spring-it-batch-" + runTag);
            assertThat(batchAction.isSuccess()).isTrue();
            assertThat(batchAction.getStatus()).isIn("SUCCESS", "SUCCEEDED", "COMMITTED");
            equipmentService.restoreBaselineEquipment();

            ActionStagePlanResult committedPlan = equipmentService.stageAndCommitPlan("spring-it-plan-commit-" + runTag);
            assertThat(committedPlan.isCommitted()).isTrue();
            equipmentService.restoreBaselineEquipment();

            ActionStagePlanResult rolledBackPlan = equipmentService.stageAndRollbackPlan("spring-it-plan-rb-" + runTag);
            assertThat(rolledBackPlan.isRolledBack()).isTrue();
        } finally {
            equipmentService.restoreBaselineEquipment();
        }

        // Upload & unbind temp media on EQ-002 so EQ-001's seeded manual_doc binding remains untouched
        Map<String, Object> tier2 = equipmentService.evaluateTier2GovernanceAndMedia("EQ-002", runTag);
        assertThat(
                "BLOCK".equals(tier2.get("dmnVerdict"))
                        || "GATE_SHORT_CIRCUIT".equals(tier2.get("dmnStatus"))
                        || Boolean.TRUE.equals(tier2.get("dmnGateTriggered"))).isTrue();
        assertThat(tier2.get("canWriteEquipment")).isEqualTo(Boolean.TRUE);
        assertThat(String.valueOf(tier2.get("uploadedAssetId"))).isNotBlank();

        // 6. Service Principal OAuth2 client_credentials automatic caching
        ServicePrincipalTokenProvider spProvider = ServicePrincipalTokenProvider.builder()
                .tokenEndpoint(envOrDefault("LOAMBASE_TOKEN_URL", baseUrl + "/api/v1/iam/oauth/token"))
                .clientId(envOrDefault("LOAMBASE_CLIENT_ID", "spring-boot3-service"))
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

        // 7. Standalone client verification (CRUD + stage -> commit & 3-PII CLS masking via formatField)
        String adminToken = envOrDefault("LOAMBASE_TOKEN", "tck-admin-token");
        String memberToken = envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token");
        Map<String, Object> plainSummary = PlainJavaClientExample.runAgainst(
                baseUrl, adminToken, memberToken, workspaceId, tenantId);
        assertThat(plainSummary.get("schemaMatched")).isEqualTo(Boolean.TRUE);
        assertThat(plainSummary.get("refRiskLevel")).isEqualTo("HIGH");
        assertThat(plainSummary.get("queryTotal")).isEqualTo(1L);
        assertThat(plainSummary.get("crudPreservedName")).isEqualTo("Plain Java 写回设备 W9");
        assertThat(plainSummary.get("committedStatus")).isEqualTo("COMMITTED");
        assertThat(plainSummary.get("ownerPhoneMasked")).isEqualTo(Boolean.TRUE);
        assertThat(plainSummary.get("ownerEmailMasked")).isEqualTo(Boolean.TRUE);
        assertThat(plainSummary.get("operatorIdCardMasked")).isEqualTo(Boolean.TRUE);
        assertThat(String.valueOf(plainSummary.get("safeOwnerPhone"))).isNotBlank().isNotEqualTo("13800138001").doesNotContain("NaN");
        assertThat(String.valueOf(plainSummary.get("safeOwnerEmail"))).isNotBlank().isNotEqualTo("lead.a1@example.com").doesNotContain("NaN");
        assertThat(String.valueOf(plainSummary.get("safeOperatorIdCard"))).isNotBlank().isNotEqualTo("420106199001011234").doesNotContain("NaN");

        // Verify spotless baseline after cleanup
        assertThat(client.objectSet(TckEquipment.OBJECT_NAME, TckEquipment.class).count()).isEqualTo(2L);

        // Cross-tenant 403 error contract check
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
