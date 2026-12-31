package com.loambase.examples;

import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.action.ActionRequest;
import com.loambase.osdk.runtime.action.ActionResult;
import com.loambase.osdk.runtime.metric.MetricResult;
import com.loambase.osdk.runtime.query.AggregateSpec;
import com.loambase.osdk.runtime.query.FilterExpr;
import com.loambase.osdk.runtime.query.PageResult;
import com.loambase.osdk.runtime.query.SortSpec;
import java.util.Collections;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Spring service backed by the auto-configured {@link LoambaseClient} bean.
 */
@Service
public class EquipmentService {

    private final LoambaseClient client;

    public EquipmentService(LoambaseClient client) {
        this.client = client;
    }

    public PageResult<Map<String, Object>> listRunningHighOee() {
        return client.rawObjectSet("tck_equipment")
                .where(FilterExpr.and(
                        FilterExpr.eq("status", "RUNNING"),
                        FilterExpr.gte("oee_pct", 80)))
                .orderBy(SortSpec.desc("oee_pct"))
                .limit(20)
                .fetchPage();
    }

    public PageResult<Map<String, Object>> aggregateAssetValueByStatus() {
        return client.rawObjectSet("tck_equipment")
                .aggregate(
                        Collections.singletonList(AggregateSpec.sum("unit_cost_cny", "total_asset_value")),
                        Collections.singletonList("status"));
    }

    public MetricResult evaluateAvgOeeMetric() {
        return client.metrics().evaluateDerived("tck_equipment", "avg_oee_pct", null, null);
    }

    public ActionResult dispatchMaintenance(String equipId, String priority, String reason, String idempotencyKey) {
        ActionRequest req = ActionRequest.builder()
                .primaryKeyValue(equipId)
                .param("priority", priority)
                .param("reason", reason)
                .idempotencyKey(idempotencyKey)
                .build();
        client.actions().validate("tck_equipment", "dispatch_maintenance", req);
        client.actions().dryRun("tck_equipment", "dispatch_maintenance", req);
        return client.actions().execute("tck_equipment", "dispatch_maintenance", req);
    }
}
