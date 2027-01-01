<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  formatMaskedValue,
  useHostContext,
  useOntologyAction,
  useOntologyAggregate,
  useOntologyFunction,
  useOntologyMetric,
  useOntologyQuery,
  useOntologyTimeSeries,
  useOntologyTraverse,
  usePermissions,
} from '@loambase/osdk-vue';
import {
  TckEquipmentStatusLabels,
  VALUE_TYPE_META,
  type CalcEquipmentRiskScoreInput,
  type CalcEquipmentRiskScoreOutput,
  type TckEquipment,
  type TckEquipmentBatchMarkStatusInput,
  type TckEquipmentDispatchMaintenanceInput,
  type TckWorkOrder,
} from './generated/index.js';

const statusFilter = ref<'ALL' | 'RUNNING' | 'FAULT'>('ALL');
const selectedIds = ref<string[]>([]);
const queryOptions = computed(() =>
  statusFilter.value === 'ALL'
    ? { page: 1, pageSize: 20 }
    : { where: { status: statusFilter.value }, page: 1, pageSize: 20 },
);

const {
  records,
  total,
  maskedProperties,
  loading,
  error,
  refetch,
} = useOntologyQuery<TckEquipment>('tck_equipment', queryOptions);

const { context: hostContext } = useHostContext();

const { records: statusSummary } = useOntologyAggregate<{ status: string; equip_count: number }>(
  'tck_equipment',
  {
    groupBy: ['status'],
    metrics: [{ field: 'equip_id', op: 'COUNT', alias: 'equip_count' }],
  },
);

const { nodes: linkedNodes } = useOntologyTraverse<TckWorkOrder>('tck_equipment', {
  primaryKey: 'EQ-001',
  linkName: 'equipment_work_orders',
  maxDepth: 1,
});

const { value: avgOee } = useOntologyMetric('tck_equipment', 'avg_oee_pct', {
  metricType: 'DERIVED',
});

const { series: tempSeries } = useOntologyTimeSeries('tck_equipment', 'spindle_temp_ts', {
  primaryKeys: ['EQ-001'],
});

const {
  loading: scoring,
  data: riskOutput,
  execute: runRiskScore,
} = useOntologyFunction<CalcEquipmentRiskScoreInput, CalcEquipmentRiskScoreOutput>('calc_equipment_risk_score');

const { can } = usePermissions();

const {
  submitting,
  lastResult,
  run: runAction,
} = useOntologyAction({
  invalidateObjects: ['tck_equipment'],
});

const oeeUnit = VALUE_TYPE_META['sys.percent_0_100']?.unitSymbol ?? '%';
const tempUnit = VALUE_TYPE_META['sys.temperature_c']?.unitSymbol ?? '°C';
const torqueUnit = VALUE_TYPE_META['mfg.torque_nm']?.unitSymbol ?? 'N·m';
const cnyUnit = VALUE_TYPE_META['sys.currency_cny']?.unitSymbol ?? '¥';
const usdUnit = VALUE_TYPE_META['sys.currency_usd']?.unitSymbol ?? '$';

const latestTemp = computed(() => {
  const pts = tempSeries.value[0]?.points ?? [];
  return pts.length > 0 ? pts[pts.length - 1]?.value : undefined;
});

const allSelected = computed(
  () => records.value.length > 0 && selectedIds.value.length === records.value.length,
);

function toggleRowSelection(equipId: string): void {
  if (selectedIds.value.includes(equipId)) {
    selectedIds.value = selectedIds.value.filter((id) => id !== equipId);
  } else {
    selectedIds.value = [...selectedIds.value, equipId];
  }
}

function toggleSelectAll(): void {
  if (allSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = records.value.map((r) => r.equip_id);
  }
}

async function evaluateRisk(): Promise<void> {
  await runRiskScore({ equipId: 'EQ-002', windowHours: 24 });
}

async function dispatchMaintenance(row: TckEquipment): Promise<void> {
  await runAction<TckEquipmentDispatchMaintenanceInput>('tck_equipment', 'dispatch_maintenance', {
    primaryKeyValue: row.equip_id,
    idempotencyKey: `vue-starter-${row.equip_id}-${Date.now()}`,
    input: {
      priority: 'HIGH',
      reason: `Vue starter preventive inspection for ${row.equip_name}`,
      budget_limit_cny: '5000.00',
    },
  });
}

async function batchMarkIdle(): Promise<void> {
  if (selectedIds.value.length === 0) return;
  await runAction<TckEquipmentBatchMarkStatusInput>('tck_equipment', 'batch_mark_status', {
    primaryKeyValues: selectedIds.value,
    idempotencyKey: `vue-starter-batch-${selectedIds.value.join('-')}-${Date.now()}`,
    input: {
      target_status: 'IDLE',
    },
  });
  selectedIds.value = [];
}
</script>

<template>
  <main class="shell">
    <header class="header">
      <div>
        <h1>Loambase OSDK · Vue 3 Starter</h1>
        <p class="subtitle">
          CLI-Generated Bridge Types · Query · Derived Metric · Time-Series · Function · Single &amp; Batch Actions · RBAC &amp; CLS
        </p>
      </div>
      <div class="controls">
        <select v-model="statusFilter" aria-label="Status filter">
          <option value="ALL">All Statuses</option>
          <option value="RUNNING">{{ TckEquipmentStatusLabels.RUNNING }} (RUNNING)</option>
          <option value="FAULT">{{ TckEquipmentStatusLabels.FAULT }} (FAULT)</option>
        </select>
        <button type="button" :disabled="loading" @click="refetch">
          {{ loading ? 'Loading...' : 'Refresh' }}
        </button>
        <button type="button" :disabled="scoring" @click="evaluateRisk">
          {{ scoring ? 'Scoring...' : 'Run Risk Function' }}
        </button>
        <button
          type="button"
          class="btn-action"
          :disabled="submitting || selectedIds.length === 0 || !can('ACTION', 'tck_equipment.batch_mark_status', 'EXECUTE')"
          @click="batchMarkIdle"
        >
          Batch Mark IDLE ({{ selectedIds.length }})
        </button>
      </div>
    </header>

    <section class="kpis">
      <div class="kpi-card">
        <div class="kpi-label">Matched Equipment</div>
        <div class="kpi-value">{{ total }}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Derived Avg OEE</div>
        <div class="kpi-value">{{ avgOee ?? '—' }}{{ oeeUnit }}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">EQ-001 Spindle Temp</div>
        <div class="kpi-value">{{ latestTemp !== undefined ? `${latestTemp}${tempUnit}` : '—' }}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Risk Function · Groups / Links</div>
        <div class="kpi-value">
          {{ riskOutput ? `${riskOutput.riskScore} (${riskOutput.level})` : `${statusSummary.length} grp / ${linkedNodes.length} lnk` }}
        </div>
        <div class="kpi-label">Workspace: {{ hostContext?.workspaceId ?? 'ws_tck_standard' }}</div>
      </div>
    </section>

    <p v-if="error" class="alert error">Error: {{ error.message }}</p>
    <p v-if="lastResult" class="alert success">
      Action status: {{ lastResult.status }}
    </p>

    <section class="card">
      <table class="table">
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                aria-label="Select all equipment"
                :checked="allSelected"
                @change="toggleSelectAll"
              />
            </th>
            <th>Equip ID</th>
            <th>Name</th>
            <th>Status</th>
            <th>OEE ({{ oeeUnit }})</th>
            <th>Torque ({{ torqueUnit }})</th>
            <th>Asset ({{ cnyUnit }} / {{ usdUnit }})</th>
            <th>Owner PII (CLS)</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in records" :key="row.equip_id">
            <td>
              <input
                type="checkbox"
                :aria-label="`Select ${row.equip_id}`"
                :checked="selectedIds.includes(row.equip_id)"
                @change="toggleRowSelection(row.equip_id)"
              />
            </td>
            <td><code>{{ row.equip_id }}</code></td>
            <td>{{ row.equip_name }}</td>
            <td>
              <span class="badge" :data-status="row.status">
                {{ row.status ? TckEquipmentStatusLabels[row.status] : '—' }}
              </span>
            </td>
            <td>{{ formatMaskedValue(row, 'oee_pct', maskedProperties) }}{{ oeeUnit }}</td>
            <td>{{ formatMaskedValue(row, 'spindle_torque_nm', maskedProperties) }} {{ torqueUnit }}</td>
            <td>
              {{ cnyUnit }}{{ formatMaskedValue(row, 'unit_cost_cny', maskedProperties) }} /
              {{ usdUnit }}{{ formatMaskedValue(row, 'import_price_usd', maskedProperties) }}
            </td>
            <td>
              {{ formatMaskedValue(row, 'owner_phone', maskedProperties) }} ·
              {{ formatMaskedValue(row, 'owner_email', maskedProperties) }}
            </td>
            <td>
              <button
                type="button"
                class="btn-action"
                :disabled="submitting || !can('ACTION', 'tck_equipment.dispatch_maintenance', 'EXECUTE')"
                @click="dispatchMaintenance(row)"
              >
                Dispatch Maintenance
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </main>
</template>
