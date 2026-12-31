<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  formatMaskedValue,
  useOntologyAction,
  useOntologyQuery,
} from '@loambase/osdk-vue';
import type { EquipmentRow } from './fixtures';

const statusFilter = ref<'ALL' | 'RUNNING' | 'FAULT'>('ALL');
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
} = useOntologyQuery<EquipmentRow>('tck_equipment', queryOptions);

const {
  submitting,
  lastResult,
  run: runAction,
} = useOntologyAction({
  invalidateObjects: ['tck_equipment'],
});

async function dispatchMaintenance(row: EquipmentRow): Promise<void> {
  await runAction('tck_equipment', 'dispatch_maintenance', {
    primaryKeyValue: row.equip_id,
    input: {
      priority: 'HIGH',
      reason: `Vue starter preventive inspection for ${row.equip_name}`,
    },
  });
}
</script>

<template>
  <main class="shell">
    <header class="header">
      <div>
        <h1>Loambase OSDK · Vue 3 Starter</h1>
        <p class="subtitle">
          Isomorphic transport (Hosted Bridge / Dev Proxy / Local Fixture) with CLS masking safety
        </p>
      </div>
      <div class="controls">
        <select v-model="statusFilter" aria-label="Status filter">
          <option value="ALL">All Statuses</option>
          <option value="RUNNING">RUNNING</option>
          <option value="FAULT">FAULT</option>
        </select>
        <button type="button" :disabled="loading" @click="refetch">
          {{ loading ? 'Loading...' : 'Refresh' }}
        </button>
      </div>
    </header>

    <p v-if="error" class="alert error">Error: {{ error.message }}</p>
    <p v-if="lastResult" class="alert success">
      Action status: {{ lastResult.status }}
    </p>

    <section class="card">
      <div class="meta">Total matched equipment: <strong>{{ total }}</strong></div>
      <table class="table">
        <thead>
          <tr>
            <th>Equip ID</th>
            <th>Name</th>
            <th>Status</th>
            <th>OEE (%)</th>
            <th>Asset Cost (CNY)</th>
            <th>Owner Phone (CLS)</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in records" :key="row.equip_id">
            <td><code>{{ row.equip_id }}</code></td>
            <td>{{ row.equip_name }}</td>
            <td><span class="badge" :data-status="row.status">{{ row.status }}</span></td>
            <td>{{ formatMaskedValue(row, 'oee_pct', maskedProperties) }}%</td>
            <td>{{ formatMaskedValue(row, 'unit_cost_cny', maskedProperties) }}</td>
            <td>{{ formatMaskedValue(row, 'owner_phone', maskedProperties) }}</td>
            <td>
              <button
                type="button"
                class="btn-action"
                :disabled="submitting"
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
