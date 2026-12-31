package com.loambase.examples;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.error.LoambaseException;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.PageResult;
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
    void runsEndToEndQueryAggregateMetricActionAndMasking() {
        assertThat(client).isNotNull();

        PageResult<Map<String, Object>> page = equipmentService.listRunningHighOee();
        assertThat(page.getTotal()).isEqualTo(1L);
        assertThat(page.getRecords()).hasSize(1);
        assertThat(page.getRecords().get(0).get("equip_id")).isEqualTo("EQ-001");
        assertThat(String.valueOf(page.getRecords().get(0).get("unit_cost_cny"))).isEqualTo("1250000.75");

        PageResult<Map<String, Object>> agg = equipmentService.aggregateAssetValueByStatus();
        assertThat(agg.getRecords()).hasSize(2);

        MetricResult metric = equipmentService.evaluateAvgOeeMetric();
        assertThat(metric.getDoubleValue()).isEqualTo(74.85);

        ActionResult exec = equipmentService.dispatchMaintenance(
                "EQ-002", "HIGH", "Spring Boot 3 integration test", "spring-it-001");
        assertThat(exec.isSuccess()).isTrue();
        assertThat(exec.getStatus()).isEqualTo("SUCCESS");

        // Pure JDK 8 client verification (including CLS masking)
        String adminToken = envOrDefault("LOAMBASE_TOKEN", "tck-admin-token");
        String memberToken = envOrDefault("LOAMBASE_MEMBER_TOKEN", "member-token");
        Map<String, Object> plainSummary = PlainJavaClientExample.runAgainst(
                baseUrl, adminToken, memberToken, workspaceId, tenantId);
        assertThat(plainSummary.get("queryTotal")).isEqualTo(1L);
        assertThat(plainSummary.get("committedStatus")).isEqualTo("COMMITTED");
        assertThat(plainSummary.get("ownerPhoneMasked")).isEqualTo(Boolean.TRUE);
        assertThat(plainSummary.get("safeOwnerPhone")).isEqualTo("***");

        // Cross-tenant 403 error contract check
        LoambaseClient tenantBClient = LoambaseClient.builder()
                .baseUrl(baseUrl)
                .token(envOrDefault("LOAMBASE_TENANT_B_TOKEN", "tenant-b-token"))
                .workspaceId(workspaceId)
                .tenantId("tenant-2")
                .build();
        assertThatThrownBy(() -> tenantBClient.rawObjectSet("tck_equipment").limit(5).fetchPage())
                .isInstanceOf(LoambaseException.class)
                .satisfies(err -> assertThat(((LoambaseException) err).isForbidden()).isTrue());
    }

    private static String envOrDefault(String name, String fallback) {
        String val = System.getenv(name);
        return (val == null || val.trim().isEmpty()) ? fallback : val.trim();
    }
}
