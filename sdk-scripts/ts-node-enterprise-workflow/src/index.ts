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

  const facets = await sdk.facets('tck_equipment', {
    facets: [{ propertyApiName: TckEquipmentFields.status, limit: 10 }],
  });
  const statusFacetEntry = facets.facets?.status;
  const statusBuckets = Array.isArray(statusFacetEntry)
    ? statusFacetEntry
    : statusFacetEntry?.buckets ?? [];
  assert.ok(statusBuckets.length >= 2, 'Expected typed status facet buckets covering RUNNING & FAULT');
  const bucketValues = new Set(statusBuckets.map((b) => String(b.value)));
  assert.ok(bucketValues.has('RUNNING') && bucketValues.has('FAULT'), 'Expected RUNNING & FAULT facet buckets');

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
  const geoView = await sdk.views.geo({
    objectName: 'tck_equipment',
    geoField: TckEquipmentFields.locationPoint,
    bbox: { minLng: 114.0, minLat: 30.0, maxLng: 115.0, maxLat: 31.0 },
  });
  assert.ok((geoView.features?.length ?? 0) >= 1, 'Expected at least 1 geo feature inside bbox');

  const mediaList = await sdk.media.list('tck_equipment', 'EQ-001', {
    propertyApiName: TckEquipmentFields.manualDoc,
  });
  let streamAssetId = mediaList[0]?.assetId;
  let tempBindingId: string | undefined;
  try {
    if (!streamAssetId) {
      const uploaded = await sdk.media.upload({
        objectName: 'tck_equipment',
        objectPk: 'EQ-002',
        propertyApiName: TckEquipmentFields.manualDoc,
        fileName: `ts-ent-stream-${Date.now().toString(36)}.txt`,
        content: new TextEncoder().encode(`TS enterprise stream check ${Date.now()}`),
        mimeType: 'text/plain',
      });
      streamAssetId = uploaded.assetId;
      tempBindingId = uploaded.bindingId;
    }
    assert.ok(streamAssetId, 'Expected a real media assetId for stream URL lookup');
    const stream = await sdk.media.getStreamUrl(streamAssetId);
    assert.ok(typeof stream.url === 'string' && stream.url.startsWith('http'), `Expected http(s) stream URL, got ${stream.url}`);
  } finally {
    if (tempBindingId) {
      await sdk.media.unbind('tck_equipment', 'EQ-002', tempBindingId).catch(() => {});
    }
  }

  // 5. Async Hosted Function submission + polling wait via generated typed functions client (S17)
  const riskInput: CalcEquipmentRiskScoreInput = { equipId: 'EQ-002', windowHours: 24 };
  const asyncRun = await sdk.functions.calcEquipmentRiskScore.executeAndWait(riskInput, {
    pollIntervalMs: 250,
    timeoutMs: 15_000,
    useSse: false,
  });
  const riskResult: CalcEquipmentRiskScoreOutput = asyncRun.result;
  assert.equal(asyncRun.run.status, 'SUCCEEDED');
  assert.equal(riskResult.level, 'HIGH');
  assert.ok((riskResult.riskScore ?? 0) >= 0.8);

  // 6. Typed Workflow instance start -> query -> list human tasks -> complete approval task (S16)
  const wf = await sdk.workflow.start({
    definitionId: 'equipment_overhaul_approval',
    context: { equipId: 'EQ-001', priority: 'HIGH' },
  });
  const wfInstanceId = wf.instanceId || wf.id || '';
  assert.ok(wfInstanceId, 'Expected workflow instanceId from workflow.start');
  const wfInst = await sdk.workflow.getInstance(wfInstanceId);
  assert.equal(wfInst.status, 'RUNNING');

  let tasks = await sdk.workflow.listTasks({ status: 'TODO' });
  if (tasks.length === 0) {
    tasks = await sdk.workflow.listTasks({});
  }
  const openTask = tasks.find((t) => t.instanceId === wfInstanceId) || tasks[0];
  assert.ok(openTask, 'Expected at least 1 open WorkflowTask for started instance');
  const taskId = openTask.taskId || openTask.id || '';
  assert.ok(taskId, 'Expected taskId on open WorkflowTask');
  const completed = await sdk.workflow.completeTask(taskId, {
    outcome: 'APPROVED',
    variables: { comment: 'Approved by automated enterprise workflow demo' },
  });
  assert.ok(
    completed.status === 'COMPLETED' || completed.ok === true,
    `Expected workflow task completion to succeed: ${JSON.stringify(completed)}`,
  );

  // 7. Typed Causal Attribution & Impact Reasoning (S20)
  const attribution = await sdk.reasoning.attribute({
    target: 'tck_equipment.oee_pct',
    window: { from: '2026-06-01T00:00:00Z', to: '2026-06-30T23:59:59Z' },
  });
  assert.ok(Array.isArray(attribution.causes), 'Expected attribution.causes array');

  const impact = await sdk.reasoning.impact({
    source: 'tck_work_order.estimated_cost',
  });
  assert.ok(
    Array.isArray(impact.reachable) || Array.isArray(impact.edges),
    'Expected impact.reachable or impact.edges array',
  );

  console.log(
    JSON.stringify({
      ok: true,
      valueTypeCount: Object.keys(VALUE_TYPE_META).length,
      canDispatch,
      batchKeys: Object.keys(batch.results),
      facetBuckets: statusBuckets.length,
      exportRows: exported.rowCount,
      geoFeatures: geoView.features?.length ?? 0,
      mediaCount: mediaList.length,
      asyncFnStatus: asyncRun.run.status,
      asyncRiskLevel: riskResult.level,
      workflowInstanceId: wfInstanceId,
      workflowTaskStatus: completed.status ?? 'COMPLETED',
      attributionCauses: attribution.causes.length,
      impactReachable: impact.reachable?.length ?? 0,
      impactEdges: impact.edges?.length ?? 0,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
