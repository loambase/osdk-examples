# LoamBase Java OSDK Reference (`AGENTS_JAVA.md`)

- **Package**: `com.loambase.examples.boot2.generated`
- **Java Target**: JDK 8 (immutable POJOs with Builder)
- **Workspace ID**: `ws_tck_standard`

## Quickstart (Typed Models & CLS-Safe Formatting)

```java
import com.loambase.examples.boot2.generated.OntologyClient;
import com.loambase.examples.boot2.generated.models.TckEquipment;
import com.loambase.osdk.runtime.LoambaseClient;
import com.loambase.osdk.runtime.query.PageResult;

LoambaseClient raw = LoambaseClient.builder()
        .baseUrl(System.getenv("LOAMBASE_URL"))
        .token(System.getenv("LOAMBASE_TOKEN"))
        .workspaceId("ws_tck_standard")
        .build();
OntologyClient ontology = new OntologyClient(raw);

PageResult<TckEquipment> page = ontology.tckEquipment().list(1, 20);
for (TckEquipment item : page.getRecords()) {
    // Use page.formatField(value, fieldApiName) for CLS-masked fields
    System.out.println(item);
}
```

## Generated Object Repositories

| Object API Name | Model Class | Repository Accessor |
| :--- | :--- | :--- |
| `tck_equipment` | `com.loambase.examples.boot2.generated.models.TckEquipment` | `ontology.tckEquipment()` |
| `tck_work_order` | `com.loambase.examples.boot2.generated.models.TckWorkOrder` | `ontology.tckWorkOrder()` |

## Typed Action Inputs

| Object | Action API Name | Typed Input Class | Typed Repository Methods |
| :--- | :--- | :--- | :--- |
| `tck_equipment` | `dispatch_maintenance` | `com.loambase.examples.boot2.generated.actions.TckEquipmentDispatchMaintenanceInput` | `validate/dryRun/stage/executeDispatchMaintenance(pk, input[, idempotencyKey])` |
| `tck_equipment` | `batch_mark_status` | `com.loambase.examples.boot2.generated.actions.TckEquipmentBatchMarkStatusInput` | `validate/dryRun/stage/executeBatchMarkStatus(pk, input[, idempotencyKey])` |

```java
import com.loambase.examples.boot2.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.osdk.runtime.action.ActionResult;

TckEquipmentDispatchMaintenanceInput input = TckEquipmentDispatchMaintenanceInput.builder()
        .priority("example-priority")
        .reason("example-reason")
        .budgetLimitCny(new BigDecimal("100.00"))
        .build();
ActionResult dryRun = ontology.tckEquipment().dryRunDispatchMaintenance("PK-001", input);
ActionResult result = ontology.tckEquipment().executeDispatchMaintenance("PK-001", input, "idem-001");
```

## Hosted Functions (Typed Input / Output)

- `calc_equipment_risk_score`: `ontology.callCalcEquipmentRiskScoreTyped(input)` (input: `com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreInput`, output: `com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreOutput`) — 计算设备综合风险分
- `simulate_line_rebalance`: `ontology.callSimulateLineRebalance(input)` (input: `com.loambase.examples.boot2.generated.functions.SimulateLineRebalanceInput`) — 产线产能均衡反事实仿真

```java
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreInput;
import com.loambase.examples.boot2.generated.functions.CalcEquipmentRiskScoreOutput;

CalcEquipmentRiskScoreInput input = CalcEquipmentRiskScoreInput.builder()
        .equipId("example-equipId")
        .windowHours(1)
        .build();
CalcEquipmentRiskScoreOutput output = ontology.callCalcEquipmentRiskScoreTyped(input);
```
