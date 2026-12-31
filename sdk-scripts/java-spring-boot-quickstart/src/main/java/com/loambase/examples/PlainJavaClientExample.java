package com.loambase.examples;

import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.action.ActionRequest;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.error.LoambaseException;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.AggregateSpec;
import com.loambase.osdk.runtime.query.FilterExpr;
import com.loambase.osdk.runtime.query.PageResult;
import com.loambase.osdk.runtime.query.SortSpec;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Pure JDK 8 compatible example demonstrating {@link LoambaseClient} without Spring Boot.
 */
public final class PlainJavaClientExample {

    private PlainJavaClientExample() {}

    public static Map<String, Object> runAgainst(
            String baseUrl,
            String adminToken,
            String memberToken,
            String workspaceId,
            String tenantId) {
        LoambaseClient adminClient = LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(adminToken)
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build();

        PageResult<Map<String, Object>> page = adminClient.rawObjectSet("tck_equipment")
                .where(FilterExpr.and(
                        FilterExpr.eq("status", "RUNNING"),
                        FilterExpr.gte("oee_pct", 80)))
                .orderBy(SortSpec.desc("oee_pct"))
                .limit(10)
                .fetchPage();

        PageResult<Map<String, Object>> agg = adminClient.rawObjectSet("tck_equipment")
                .aggregate(
                        Collections.singletonList(AggregateSpec.sum("unit_cost_cny", "total_asset_value")),
                        Collections.singletonList("status"));

        MetricResult metric = adminClient.metrics()
                .evaluateDerived("tck_equipment", "avg_oee_pct", null, null);

        ActionRequest req = ActionRequest.builder()
                .primaryKeyValue("EQ-002")
                .param("priority", "HIGH")
                .param("reason", "Pure JDK 8 client preventive check")
                .idempotencyKey("plain-jdk8-001")
                .build();
        ActionResult staged = adminClient.actions().stage("tck_equipment", "dispatch_maintenance", req);
        ActionResult committed = adminClient.actions().commit(staged.getRunId());

        LoambaseClient memberClient = LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(memberToken)
                .workspaceId(workspaceId)
                .tenantId(tenantId)
                .build();
        PageResult<Map<String, Object>> maskedPage = memberClient.rawObjectSet("tck_equipment")
                .limit(5)
                .fetchPage();
        Object rawPhone = maskedPage.getRecords().isEmpty()
                ? null
                : maskedPage.getRecords().get(0).get("owner_phone");
        String safePhone = PageResult.formatMaskedValue(
                rawPhone, "owner_phone", maskedPage.getMaskedProperties());

        Map<String, Object> summary = new LinkedHashMap<String, Object>();
        summary.put("queryTotal", Long.valueOf(page.getTotal()));
        summary.put("aggregateGroups", Integer.valueOf(agg.getRecords().size()));
        summary.put("avgOeePct", metric.getDoubleValue());
        summary.put("committedStatus", committed.getStatus());
        summary.put("ownerPhoneMasked", Boolean.valueOf(maskedPage.isMasked("owner_phone")));
        summary.put("safeOwnerPhone", safePhone);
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
