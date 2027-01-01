import { useMemo, useState } from 'react';
import {
  formatMaskedValue,
  useOntologyAction,
  useOntologyFunction,
  useOntologyMetric,
  useOntologyQuery,
  useOntologyTimeSeries,
  usePermissions,
} from '@loambase/osdk-react';
import {
  TckEquipmentStatusLabels,
  VALUE_TYPE_META,
  type CalcEquipmentRiskScoreInput,
  type CalcEquipmentRiskScoreOutput,
  type TckEquipment,
  type TckEquipmentBatchMarkStatusInput,
  type TckEquipmentDispatchMaintenanceInput,
} from './generated/index.js';

export function App() {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RUNNING' | 'FAULT'>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const queryOptions = useMemo(
    () => (statusFilter === 'ALL' ? { page: 1, pageSize: 20 } : { where: { status: statusFilter }, page: 1, pageSize: 20 }),
    [statusFilter],
  );

  const { records, total, maskedProperties, loading, error, refetch } =
    useOntologyQuery<TckEquipment>('tck_equipment', queryOptions);

  const avgOee = useOntologyMetric('tck_equipment', 'avg_oee_pct', { metricType: 'DERIVED' });
  const tempSeries = useOntologyTimeSeries('tck_equipment', 'spindle_temp_ts', {
    primaryKeys: ['EQ-001'],
  });
  const riskFn = useOntologyFunction<CalcEquipmentRiskScoreInput, CalcEquipmentRiskScoreOutput>(
    'calc_equipment_risk_score',
  );
  const perms = usePermissions();
  const action = useOntologyAction({
    invalidateObjects: ['tck_equipment'],
  });

  const latestTemp = tempSeries.series[0]?.points.slice(-1)[0]?.value;
  const oeeUnit = VALUE_TYPE_META['sys.percent_0_100']?.unitSymbol ?? '%';
  const tempUnit = VALUE_TYPE_META['sys.temperature_c']?.unitSymbol ?? '°C';
  const torqueUnit = VALUE_TYPE_META['mfg.torque_nm']?.unitSymbol ?? 'N·m';
  const cnyUnit = VALUE_TYPE_META['sys.currency_cny']?.unitSymbol ?? '¥';
  const usdUnit = VALUE_TYPE_META['sys.currency_usd']?.unitSymbol ?? '$';

  function toggleRowSelection(equipId: string): void {
    setSelectedIds((prev) =>
      prev.includes(equipId) ? prev.filter((id) => id !== equipId) : [...prev, equipId],
    );
  }

  function toggleSelectAll(): void {
    if (selectedIds.length === records.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(records.map((r) => r.equip_id));
    }
  }

  async function handleDispatch(row: TckEquipment): Promise<void> {
    await action.run<TckEquipmentDispatchMaintenanceInput>('tck_equipment', 'dispatch_maintenance', {
      primaryKeyValue: row.equip_id,
      idempotencyKey: `react-starter-${row.equip_id}-${Date.now()}`,
      input: {
        priority: 'HIGH',
        reason: `Preventive inspection for ${row.equip_name}`,
        budget_limit_cny: '5000.00',
      },
    });
  }

  async function handleBatchMarkIdle(): Promise<void> {
    if (selectedIds.length === 0) return;
    await action.run<TckEquipmentBatchMarkStatusInput>('tck_equipment', 'batch_mark_status', {
      primaryKeyValues: selectedIds,
      idempotencyKey: `react-starter-batch-${selectedIds.join('-')}-${Date.now()}`,
      input: {
        target_status: 'IDLE',
      },
    });
    setSelectedIds([]);
  }

  return (
    <main style={{ maxWidth: 1180, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Loambase OSDK · React Minimal Starter</h1>
          <p style={{ margin: '4px 0 0', color: '#4b5563' }}>
            CLI-Generated Bridge Types · Query · Derived Metric · Time-Series · Function · Single &amp; Batch Actions · RBAC &amp; CLS
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'RUNNING' | 'FAULT')}
          >
            <option value="ALL">All Statuses</option>
            <option value="RUNNING">{TckEquipmentStatusLabels.RUNNING} (RUNNING)</option>
            <option value="FAULT">{TckEquipmentStatusLabels.FAULT} (FAULT)</option>
          </select>
          <button type="button" onClick={() => void refetch()} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => void riskFn.execute({ equipId: 'EQ-002', windowHours: 24 })}
            disabled={riskFn.loading}
          >
            {riskFn.loading ? 'Scoring...' : 'Run Risk Function'}
          </button>
          <button
            type="button"
            disabled={
              action.submitting ||
              selectedIds.length === 0 ||
              !perms.can('ACTION', 'tck_equipment.batch_mark_status', 'EXECUTE')
            }
            onClick={() => void handleBatchMarkIdle()}
          >
            Batch Mark IDLE ({selectedIds.length})
          </button>
        </div>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>Matched Equipment</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{total}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>Derived Avg OEE</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{avgOee.value ?? '—'}{oeeUnit}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>EQ-001 Latest Spindle Temp</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{latestTemp !== undefined ? `${latestTemp}${tempUnit}` : '—'}</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>Risk Score Function</div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {riskFn.data ? `${riskFn.data.riskScore} (${riskFn.data.level})` : 'Not run'}
          </div>
        </div>
      </section>

      {error && <p style={{ color: '#991b1b' }}>Error: {error.message}</p>}
      {action.lastResult && <p style={{ color: '#166534' }}>Last action status: {action.lastResult.status}</p>}

      <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', border: '1px solid #e5e7eb' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', padding: 10 }}>
              <input
                type="checkbox"
                aria-label="Select all equipment"
                checked={records.length > 0 && selectedIds.length === records.length}
                onChange={toggleSelectAll}
              />
            </th>
            <th style={{ textAlign: 'left', padding: 10 }}>Equip ID</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Name</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Status</th>
            <th style={{ textAlign: 'left', padding: 10 }}>OEE ({oeeUnit})</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Torque ({torqueUnit})</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Asset ({cnyUnit} / {usdUnit})</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Owner PII (CLS)</th>
            <th style={{ textAlign: 'left', padding: 10 }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {records.map((row) => (
            <tr key={row.equip_id} style={{ borderTop: '1px solid #f3f4f6' }}>
              <td style={{ padding: 10 }}>
                <input
                  type="checkbox"
                  aria-label={`Select ${row.equip_id}`}
                  checked={selectedIds.includes(row.equip_id)}
                  onChange={() => toggleRowSelection(row.equip_id)}
                />
              </td>
              <td style={{ padding: 10 }}><code>{row.equip_id}</code></td>
              <td style={{ padding: 10 }}>{row.equip_name}</td>
              <td style={{ padding: 10 }}>{row.status ? TckEquipmentStatusLabels[row.status] : '—'}</td>
              <td style={{ padding: 10 }}>{formatMaskedValue(row, 'oee_pct', maskedProperties)}{oeeUnit}</td>
              <td style={{ padding: 10 }}>{formatMaskedValue(row, 'spindle_torque_nm', maskedProperties)} {torqueUnit}</td>
              <td style={{ padding: 10 }}>
                {cnyUnit}{formatMaskedValue(row, 'unit_cost_cny', maskedProperties)} / {usdUnit}{formatMaskedValue(row, 'import_price_usd', maskedProperties)}
              </td>
              <td style={{ padding: 10 }}>
                {formatMaskedValue(row, 'owner_phone', maskedProperties)} · {formatMaskedValue(row, 'owner_email', maskedProperties)}
              </td>
              <td style={{ padding: 10 }}>
                <button
                  type="button"
                  disabled={action.submitting || !perms.can('ACTION', 'tck_equipment.dispatch_maintenance', 'EXECUTE')}
                  onClick={() => void handleDispatch(row)}
                >
                  Dispatch Maintenance
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
