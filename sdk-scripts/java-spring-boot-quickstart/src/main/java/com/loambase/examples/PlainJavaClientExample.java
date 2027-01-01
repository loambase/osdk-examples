package com.loambase.examples;

import com.loambase.examples.EquipmentService.AssetStatusAgg;
import com.loambase.examples.generated.OntologyClient;
import com.loambase.examples.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.examples.generated.enums.TckEquipmentStatus;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreParams;
import com.loambase.examples.generated.models.TckEquipment;
import com.loambase.examples.generated.models.TckEquipmentCreateInput;
import com.loambase.examples.generated.models.TckEquipmentPatch;
import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.SchemaVerificationResult;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.error.LoambaseException;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.AggregateSpec;
import com.loambase.osdk.runtime.query.FilterExpr;
import com.loambase.osdk.runtime.query.PageResult;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Standalone non-Spring Java example built on CLI-generated {@link OntologyClient}.
 */
public final class PlainJavaClientExample {

    private PlainJavaClientExample() {}

    public static Map<String, Object> runAgainst(
            String baseUrl,
            String adminToken,
            String memberToken,
            String workspaceId,
            String tenantId) {
        OntologyClient adminOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(adminToken)
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build());

        SchemaVerificationResult sv = adminOntology.verifySchema();

        PageResult<TckEquipment> page = adminOntology.tckEquipment().query()
                .where(FilterExpr.and(
                        TckEquipment.STATUS.eq(TckEquipmentStatus.RUNNING),
                        TckEquipment.OEE_PCT.gte(80.0)))
                .orderBy(TckEquipment.OEE_PCT.desc())
                .limit(10)
                .fetchPage();

        CalcEquipmentRiskScoreOutput refRisk = page.getRecords().isEmpty()
                ? null
                : adminOntology.tckEquipment().of(page.getRecords().get(0))
                        .calcEquipmentRiskScore(new CalcEquipmentRiskScoreParams(24));

        PageResult<AssetStatusAgg> agg = adminOntology.tckEquipment().query()
                .aggregate(
                        Collections.singletonList(AggregateSpec.sum(TckEquipment.FIELD_UNIT_COST_CNY, "total_asset_value")),
                        Collections.singletonList(TckEquipment.FIELD_STATUS),
                        AssetStatusAgg.class);

        MetricResult metric = adminOntology.tckEquipment().evaluateAvgOeePct();

        // Direct CRUD + sparse patch + cleanup on standalone client
        String runTag = envOrDefault("LOAMBASE_RUN_TAG", Long.toString(System.currentTimeMillis(), 36));
        String plainPk = "EQ-J17-W9-" + runTag;
        TckEquipment patched;
        try {
            adminOntology.tckEquipment().create(TckEquipmentCreateInput.builder()
                    .equipId(plainPk)
                    .equipName("Plain Java 写回设备 W9")
                    .status(TckEquipmentStatus.RUNNING)
                    .oeePct(88.0)
                    .build());
            adminOntology.tckEquipment().update(
                    plainPk,
                    TckEquipmentPatch.builder().status(TckEquipmentStatus.IDLE).oeePct(84.0).build());
            patched = adminOntology.tckEquipment().getByPrimaryKey(plainPk).orElseThrow();
        } finally {
            try { adminOntology.tckEquipment().delete(plainPk); } catch (RuntimeException ignored) {}
        }

        ActionResult committed;
        try {
            TckEquipmentDispatchMaintenanceInput stageInput = new TckEquipmentDispatchMaintenanceInput(
                    "HIGH", "Plain Java client preventive check", new BigDecimal("5000.00"));
            ActionResult staged = adminOntology.tckEquipment()
                    .stageDispatchMaintenance("EQ-002", stageInput, "plain-java-" + runTag);
            committed = adminOntology.actions().commit(staged.getRunId());
        } finally {
            try {
                adminOntology.tckEquipment().update(
                        "EQ-002",
                        TckEquipmentPatch.builder()
                                .status(TckEquipmentStatus.FAULT)
                                .notesRich("<p>待换保护镜片</p>")
                                .build());
            } catch (RuntimeException ignored) {}
        }

        // #region java-security-cls
        OntologyClient memberOntology = new OntologyClient(LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(memberToken)
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build());
        PageResult<TckEquipment> maskedPage = memberOntology.tckEquipment().query()
                .limit(5)
                .fetchPage();
        TckEquipment maskedEq = maskedPage.getRecords().isEmpty() ? null : maskedPage.getRecords().get(0);
        String safePhone = maskedPage.formatField(
                maskedEq == null ? null : maskedEq.ownerPhone(), TckEquipment.FIELD_OWNER_PHONE);
        String safeEmail = maskedPage.formatField(
                maskedEq == null ? null : maskedEq.ownerEmail(), TckEquipment.FIELD_OWNER_EMAIL);
        String safeIdCard = maskedPage.formatField(
                maskedEq == null ? null : maskedEq.operatorIdCard(), TckEquipment.FIELD_OPERATOR_ID_CARD);
        // #endregion java-security-cls

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("schemaMatched", sv.isMatched());
        summary.put("refRiskLevel", refRisk == null ? null : refRisk.level());
        summary.put("queryTotal", page.getTotal());
        summary.put("aggregateGroups", agg.getRecords().size());
        summary.put("avgOeePct", metric.getDoubleValue());
        summary.put("crudPreservedName", patched.equipName());
        summary.put("committedStatus", committed.getStatus());
        summary.put("ownerPhoneMasked", maskedPage.isMasked(TckEquipment.FIELD_OWNER_PHONE));
        summary.put("ownerEmailMasked", maskedPage.isMasked(TckEquipment.FIELD_OWNER_EMAIL));
        summary.put("operatorIdCardMasked", maskedPage.isMasked(TckEquipment.FIELD_OPERATOR_ID_CARD));
        summary.put("safeOwnerPhone", safePhone);
        summary.put("safeOwnerEmail", safeEmail);
        summary.put("safeOperatorIdCard", safeIdCard);
        return summary;
    }

    public static void main(String[] args) {
        String baseUrl = envOrDefault("LOAMBASE_BASE_URL", "http://127.0.0.1:18080");
        String adminToken = envOrDefault("LOAMBASE_TOKEN", "tck-admin-token");
        String memberToken = envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token");
        String workspaceId = envOrDefault("LOAMBASE_WORKSPACE_ID", "ws_tck_standard");
        String tenantId = envOrDefault("LOAMBASE_TENANT_ID", "tenant-1");

        try {
            Map<String, Object> result = runAgainst(baseUrl, adminToken, memberToken, workspaceId, tenantId);
            System.out.println("PlainJavaClientExample OK: " + result);
        } catch (LoambaseException ex) {
            System.err.println("LoamBase API error: " + ex.getMessage());
            System.exit(1);
        }
    }

    private static String envOrDefault(String name, String fallback) {
        String val = System.getenv(name);
        return (val == null || val.trim().isEmpty()) ? fallback : val.trim();
    }
}
