# LoamBase Java OSDK Reference (`AGENTS_JAVA.md`)

- **Package**: `com.loambase.examples.generated`
- **Java Target**: JDK 17 (Java 17 records)
- **Workspace ID**: `ws_tck_standard`

## Quickstart (Typed Models & CLS-Safe Formatting)

```java
import com.loambase.examples.generated.OntologyClient;
import com.loambase.examples.generated.models.TckEquipment;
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
| `tck_equipment` | `com.loambase.examples.generated.models.TckEquipment` | `ontology.tckEquipment()` |
| `tck_work_order` | `com.loambase.examples.generated.models.TckWorkOrder` | `ontology.tckWorkOrder()` |

## Typed Action Inputs

| Object | Action API Name | Typed Input Class | Typed Repository Methods |
| :--- | :--- | :--- | :--- |
| `tck_equipment` | `dispatch_maintenance` | `com.loambase.examples.generated.actions.TckEquipmentDispatchMaintenanceInput` | `validate/dryRun/stage/executeDispatchMaintenance(pk, input[, idempotencyKey])` |
| `tck_equipment` | `batch_mark_status` | `com.loambase.examples.generated.actions.TckEquipmentBatchMarkStatusInput` | `validate/dryRun/stage/executeBatchMarkStatus(pk, input[, idempotencyKey])` |

```java
import com.loambase.examples.generated.actions.TckEquipmentDispatchMaintenanceInput;
import com.loambase.osdk.runtime.action.ActionResult;

TckEquipmentDispatchMaintenanceInput input = new TckEquipmentDispatchMaintenanceInput("example-priority", "example-reason", new BigDecimal("100.00"));
ActionResult dryRun = ontology.tckEquipment().dryRunDispatchMaintenance("PK-001", input);
ActionResult result = ontology.tckEquipment().executeDispatchMaintenance("PK-001", input, "idem-001");
```

## Hosted Functions (Typed Input / Output)

- `calc_equipment_risk_score`: `ontology.callCalcEquipmentRiskScoreTyped(input)` (input: `com.loambase.examples.generated.functions.CalcEquipmentRiskScoreInput`, output: `com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput`) — 计算设备综合风险分
- `simulate_line_rebalance`: `ontology.callSimulateLineRebalance(input)` (input: `com.loambase.examples.generated.functions.SimulateLineRebalanceInput`) — 产线产能均衡反事实仿真

```java
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreInput;
import com.loambase.examples.generated.functions.CalcEquipmentRiskScoreOutput;

CalcEquipmentRiskScoreInput input = new CalcEquipmentRiskScoreInput("example-equipId", 1);
CalcEquipmentRiskScoreOutput output = ontology.callCalcEquipmentRiskScoreTyped(input);
```
