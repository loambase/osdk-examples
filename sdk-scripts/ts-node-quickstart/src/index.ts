import assert from 'node:assert/strict';
import { OntologyClient } from '@loambase/osdk-runtime';

interface EquipmentProps {
  equip_id: string;
  equip_name: string;
  status: string;
  oee_pct: number;
  unit_cost_cny: string;
  owner_phone: string;
  [key: string]: unknown;
}

const baseUrl = process.env.LOAMBASE_BASE_URL || 'http://127.0.0.1:18080';
const token = process.env.LOAMBASE_TOKEN || 'tck-admin-token';
const memberToken = process.env.LOAMBASE_MEMBER_TOKEN || 'member-token';
const workspaceId = process.env.LOAMBASE_WORKSPACE_ID || 'ws_tck_standard';
const tenantId = process.env.LOAMBASE_TENANT_ID || 'tenant-1';

async function main(): Promise<void> {
  const client = new OntologyClient({
    baseUrl,
    authToken: token,
    workspaceId,
    tenantId,
  });

  client.registerObjectType({
    objectTypeName: 'tck_equipment',
    apiName: 'tck_equipment',
    primaryKeyPropertyApiName: 'equip_id',
  });

  // 1. Filtered & sorted query
  const page = await client
    .object<EquipmentProps>('tck_equipment')
    .query()
    .where('status', 'eq', 'RUNNING')
    .where('oee_pct', 'gte', 80)
    .orderBy('oee_pct', 'desc')
    .limit(10)
    .execute();

  assert.equal(page.total, 1, 'Expected 1 RUNNING equipment with OEE >= 80');
  assert.equal(page.data[0]?.properties.equip_id, 'EQ-001');
  assert.equal(String(page.data[0]?.properties.unit_cost_cny), '1250000.75');

  // 2. Derived metric evaluation
  const metric = await client.metric.evaluate('avg_oee_pct', {
    objectTypeName: 'tck_equipment',
    metricType: 'DERIVED',
  });
  assert.ok(Math.abs(Number(metric.value) - 74.85) < 0.01, `Unexpected avg_oee_pct: ${metric.value}`);

  // 3. Governed Action lifecycle: validate -> dryRun -> execute
  const actionOpts = {
    objectTypeName: 'tck_equipment',
    onObject: { objectTypeName: 'tck_equipment', primaryKey: 'EQ-002' },
    idempotencyKey: 'ts-quickstart-001',
  };
  const valRes = await client.action.validate(
    'dispatch_maintenance',
    { priority: 'HIGH', reason: 'Quickstart validation check' },
    actionOpts,
  );
  assert.equal(valRes.success, true);

  const dryRes = await client.action.dryRun(
    'dispatch_maintenance',
    { priority: 'HIGH', reason: 'Quickstart dry-run preview' },
    actionOpts,
  );
  assert.equal(dryRes.status, 'DRY_RUN');

  const execRes = await client.action.execute(
    'dispatch_maintenance',
    { priority: 'HIGH', reason: 'Quickstart execution' },
    actionOpts,
  );
  assert.equal(execRes.success, true);
  assert.equal(execRes.status, 'SUCCESS');

  // 4. CLS masking check with WS_MEMBER token
  const memberClient = new OntologyClient({
    baseUrl,
    authToken: memberToken,
    workspaceId,
    tenantId,
  });
  memberClient.registerObjectType({
    objectTypeName: 'tck_equipment',
    apiName: 'tck_equipment',
    primaryKeyPropertyApiName: 'equip_id',
  });
  const maskedPage = await memberClient.object<EquipmentProps>('tck_equipment').query().limit(5).execute();
  assert.equal(maskedPage.maskedProperties?.owner_phone, 'MASK');
  assert.equal(maskedPage.data[0]?.properties.owner_phone, '***');

  console.log(
    JSON.stringify({
      ok: true,
      matchedTotal: page.total,
      avgOeePct: metric.value,
      actionRunId: execRes.runId,
      maskedOwnerPhone: maskedPage.data[0]?.properties.owner_phone,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
