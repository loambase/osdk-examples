import assert from 'node:assert/strict';
import {
  OntologySdk,
  TckEquipmentFields,
  VALUE_TYPE_META,
  type CalcEquipmentRiskScoreInput,
  type CalcEquipmentRiskScoreOutput,
} from './generated/index.js';

const baseUrl = process.env.LOAMBASE_BASE_URL || 'http://127.0.0.1:18080';
const token = process.env.LOAMBASE_TOKEN || 'tck-admin-token';
const workspaceId = process.env.LOAMBASE_WORKSPACE_ID || 'ws_tck_standard';
const tenantId = process.env.LOAMBASE_TENANT_ID || 'tenant-1';

async function main(): Promise<void> {
  const sdk = new OntologySdk({
    baseUrl,
    authToken: token,
    workspaceId,
    tenantId,
  });

  // Verify generated semantic ValueTypes catalog (15 system + 2 custom = 17)
  assert.equal(Object.keys(VALUE_TYPE_META).length, 17);
  assert.equal(VALUE_TYPE_META['mfg.torque_nm']?.unitSymbol, 'N·m');

  // 1. RBAC Permissions probe (S03)
  const canDispatch = await sdk.permissions.can('ACTION', 'tck_equipment.dispatch_maintenance', 'EXECUTE');
  assert.equal(canDispatch, true, 'Expected admin token to have EXECUTE permission');

  // 2. Batch concurrent queries & Typed Facets (S07) using generated wire field constants
  const batch = await sdk.batchQuery({
    allEquipment: { objectName: 'tck_equipment', page: { current: 1, size: 10 } },
    runningOnly: {
      objectName: 'tck_equipment',
      filters: { propertyApiName: TckEquipmentFields.status, operator: 'EQUALS', value: 'RUNNING' },
    },
  });
  assert.equal(batch.results.allEquipment?.ok, true);
  assert.equal(batch.results.runningOnly?.ok, true);

  const facets = await sdk.facets('tck_equipment', { fields: [TckEquipmentFields.status] });
  assert.ok(facets.facets?.status?.length, 'Expected typed status facet buckets');

  // 3. Governed CSV Export & Query Explain Plan (S10)
  const exported = await sdk.exportQuery(
    { objectName: 'tck_equipment' },
    { format: 'CSV', fileName: 'tck_equipment.csv' },
  );
  const csvText = new TextDecoder().decode(exported.buffer);
  assert.ok(csvText.includes('EQ-001'), 'Expected EQ-001 row in exported CSV');
  assert.equal(exported.rowCount, 2);

  const plan = await sdk.explainSpec({ objectName: 'tck_equipment' });
  assert.ok(plan, 'Expected query explain plan payload');

  // 4. Typed Geo View primitive (S12) & Typed Unstructured Media stream URL (S13)
  const geoView = await sdk.views.geo({ objectName: 'tck_equipment', bbox: [114.0, 30.0, 115.0, 31.0] });
  assert.equal(geoView.total, 1);

  const mediaList = await sdk.media.list('tck_equipment', 'EQ-001', {
    propertyApiName: TckEquipmentFields.manualDoc,
  });
  assert.ok(mediaList.length >= 1, 'Expected at least 1 typed MediaAssetInfo attachment');
  const stream = await sdk.media.getStreamUrl(mediaList[0]!.assetId);
  assert.ok(stream.url.includes('media_doc_001'));

  // 5. Async Hosted Function submission + polling wait via generated typed functions client (S17)
  const riskInput: CalcEquipmentRiskScoreInput = { equipId: 'EQ-002', windowHours: 24 };
  const asyncRun = await sdk.functions.calcEquipmentRiskScore.executeAndWait(riskInput, {
    pollIntervalMs: 150,
    timeoutMs: 5000,
    useSse: false,
  });
  const riskResult: CalcEquipmentRiskScoreOutput = asyncRun.result;
  assert.equal(asyncRun.run.status, 'SUCCEEDED');
  assert.equal(riskResult.level, 'HIGH');

  // 6. Typed Workflow instance start -> query -> list human tasks -> complete approval task (S16)
  const wf = await sdk.workflow.start('equipment_overhaul_approval', { equipId: 'EQ-002', priority: 'HIGH' });
  const wfInst = await sdk.workflow.getInstance(wf.instanceId || 'wf_inst_001');
  assert.equal(wfInst.status, 'RUNNING');
  const tasks = await sdk.workflow.listTasks({ instanceId: wf.instanceId || 'wf_inst_001' });
  assert.ok(tasks.length >= 1, 'Expected at least 1 open WorkflowTask');
  const completed = await sdk.workflow.completeTask(tasks[0]!.taskId || 'wf_task_001', {
    outcome: 'APPROVED',
    comment: 'Approved by automated enterprise workflow demo',
  });
  assert.equal(completed.status, 'COMPLETED');

  // 7. Typed Causal Attribution Reasoning (S20)
  const attribution = await sdk.reasoning.attribute({
    objectName: 'tck_equipment',
    metricApiName: 'avg_oee_pct',
    dimensions: [TckEquipmentFields.lineNo],
  });
  assert.ok((attribution.topFactors?.length ?? 0) >= 1, 'Expected typed topFactors');

  console.log(
    JSON.stringify({
      ok: true,
      valueTypeCount: Object.keys(VALUE_TYPE_META).length,
      canDispatch,
      batchKeys: Object.keys(batch.results),
      exportRows: exported.rowCount,
      geoTotal: geoView.total,
      mediaCount: mediaList.length,
      asyncFnStatus: asyncRun.run.status,
      asyncRiskLevel: riskResult.level,
      workflowTaskStatus: completed.status,
      attributionFactors: attribution.topFactors?.length ?? 0,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
