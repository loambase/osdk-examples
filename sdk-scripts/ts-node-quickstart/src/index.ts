import assert from 'node:assert/strict';
import {
  createServicePrincipalTokenProvider,
  OntologyRuntimeError,
} from '@loambase/osdk-runtime';
import {
  OntologySdk,
  TckEquipmentFields,
  TckEquipmentStatusLabels,
  TckWorkOrderSeverityLabels,
  VALUE_TYPE_META,
  type CalcEquipmentRiskScoreOutput,
  type CalcEquipmentRiskScoreParams,
  type TckEquipmentBatchMarkStatusInput,
  type TckEquipmentCreateInput,
  type TckEquipmentDispatchMaintenanceInput,
  type TckEquipmentUpdateInput,
  type TckEquipmentUpsertInput,
} from './generated/index.js';

const baseUrl = process.env.LOAMBASE_BASE_URL || 'http://127.0.0.1:18080';
const memberToken = process.env.LOAMBASE_MEMBER_TOKEN || 'member-token';
const tenantBToken = process.env.LOAMBASE_TENANT_B_TOKEN || 'tenant-b-token';
const workspaceId = process.env.LOAMBASE_WORKSPACE_ID || 'ws_tck_standard';
const tenantId = process.env.LOAMBASE_TENANT_ID || 'tenant-1';

async function main(): Promise<void> {
  // #region ts-init-query
  // 0. Service Principal OAuth2 client_credentials provider + OntologySdk.fromEnv() + verifySchema()
  const tokenProvider = createServicePrincipalTokenProvider({
    tokenUrl: `${baseUrl}/oauth/token`,
    clientId: process.env.LOAMBASE_CLIENT_ID || 'ts-node-service',
    clientSecret: process.env.LOAMBASE_CLIENT_SECRET || 'demo-secret',
    tenantId,
  });

  const sdk = OntologySdk.fromEnv({
    baseUrl,
    authToken: tokenProvider,
    workspaceId,
    tenantId,
  });

  const sv = await sdk.verifySchema();
  assert.equal(sv.matches, true, `Schema drift detected: expected=${sv.expectedFingerprint} live=${sv.liveFingerprint}`);

  // Verify ALL 17 semantic ValueTypes in generated VALUE_TYPE_META (15 system + 2 custom)
  assert.equal(Object.keys(VALUE_TYPE_META).length, 17);
  assert.equal(VALUE_TYPE_META['mfg.torque_nm']?.unitSymbol, 'N·m');
  assert.equal(VALUE_TYPE_META['mfg.torque_nm']?.unitDimension, 'TORQUE');
  assert.equal(VALUE_TYPE_META['mfg.work_order_severity']?.polarity, 'LOWER_IS_BETTER');
  assert.equal(VALUE_TYPE_META['sys.currency_cny']?.unitSymbol, '¥');
  assert.equal(VALUE_TYPE_META['sys.currency_usd']?.unitSymbol, '$');

  // 1. Palantir-style $where strongly-typed predicates & sorting via generated sdk.tckEquipment
  const page = await sdk.tckEquipment
    .query()
    .where({
      status: { $eq: 'RUNNING' },
      oeePct: { $gte: 80 },
    })
    .orderBy(TckEquipmentFields.oeePct, 'desc')
    .limit(10)
    .execute();

  assert.equal(page.total, 1, 'Expected 1 RUNNING equipment with OEE >= 80');
  const equip = page.data[0];
  assert.ok(equip, 'Expected first matching TckEquipmentObject');

  // Assert ALL 16 physical PropertyTypes (+ Enum & Derived) via typed getters on EQ-001
  assert.equal(equip.equipId, 'EQ-001');
  assert.equal(equip.equipName, '五轴龙门加工中心 A1');
  assert.equal(equip.status, 'RUNNING');
  assert.equal(TckEquipmentStatusLabels[equip.status], '运行中');
  assert.equal(equip.healthGrade, 'A');
  assert.ok(equip.notesRich.includes('主轴高精度校准完成'));
  assert.equal(equip.lineNo, 1);
  assert.equal(equip.cycleCount, 900719925474001);
  assert.equal(equip.oeePct, 88.5);
  assert.equal(equip.defectRatePpm, 120.5);
  assert.equal(equip.cycleTimeSec, 42.5);
  assert.equal(equip.spindleLengthMm, 1250.0);
  assert.equal(equip.machineMassKg, 8450.5);
  assert.equal(equip.installLat, 30.5928);
  assert.equal(equip.installLon, 114.3055);
  assert.equal(equip.spindleTorqueNm, 385.2);
  assert.equal(String(equip.unitCostCny), '1250000.75');
  assert.equal(String(equip.importPriceUsd), '173611.21');
  assert.equal(equip.isCritical, true);
  assert.equal(equip.commissionedDate, '2024-03-15');
  assert.equal(equip.lastHeartbeatAt, '2026-12-30T08:30:00Z');
  assert.deepEqual(equip.tags, ['bottleneck', 'cnc-5axis']);
  assert.equal(equip.specPayload?.vendor, 'Shenyang-CNC');
  assert.equal(equip.locationPoint?.type, 'Point');
  assert.deepEqual(equip.locationPoint?.coordinates, [114.3055, 30.5928]);
  assert.equal(equip.safetyZone?.type, 'Polygon');
  assert.equal(equip.manualDoc, 'media_doc_001');
  assert.deepEqual(equip.inspectionPhotos, ['media_img_001', 'media_img_002']);
  assert.equal(equip.ownerPhone, '13800138001');
  assert.equal(equip.ownerEmail, 'lead.a1@example.com');
  assert.equal(equip.operatorIdCard, '420106199001011234');
  assert.equal(equip.twinPortalUrl, 'https://twin.example.com/equip/EQ-001');

  // Extended string filter operator via typed $where: $ilike
  const ilikePage = await sdk.tckEquipment
    .query()
    .where({ equipName: { $ilike: '%龙门%' } })
    .execute();
  assert.equal(ilikePage.total, 1);
  assert.equal(ilikePage.data[0]?.equipId, 'EQ-001');
  // #endregion ts-init-query

  // #region ts-traverse-metric
  // 2. Strongly-typed 1:N Link traversal -> TckWorkOrderObject
  const linkedOrders = await equip.equipmentWorkOrders().load();
  assert.ok(linkedOrders.data.length >= 1, 'Expected at least 1 linked TckWorkOrderObject');
  const wo = linkedOrders.data[0]!;
  assert.equal(wo.woId, 'WO-1001');
  assert.equal(wo.severity, 'HIGH');
  assert.equal(TckWorkOrderSeverityLabels[wo.severity], '高');
  assert.equal(String(wo.estimatedCost), '4800.50');
  assert.equal(wo.plannedDurationMin, 90);
  assert.equal(wo.assigneeEmail, 'maint.eng@example.com');

  // 3. Derived metric evaluation via generated repository method
  const metric = await sdk.tckEquipment.avgOeePct();
  assert.ok(Math.abs(Number(metric.value) - 74.85) < 0.01, `Unexpected avg_oee_pct: ${metric.value}`);
  // #endregion ts-traverse-metric

  // #region ts-timeseries-geo
  // 4. Extended spatial & time-series $where predicates ($geoBbox + $tsAggCompare) + Time-Series curve
  const geoFiltered = await sdk.tckEquipment
    .query()
    .where({ locationPoint: { $geoBbox: [114.3, 30.59, 114.31, 30.595] } })
    .execute();
  assert.equal(geoFiltered.total, 1);
  assert.equal(geoFiltered.data[0]?.equipId, 'EQ-001');

  const tsFiltered = await sdk.tckEquipment
    .query()
    .where({ spindleTempTs: { $tsAggCompare: { agg: 'MAX', op: 'GTE', threshold: 50 } } })
    .execute();
  assert.equal(tsFiltered.total, 1);
  assert.equal(tsFiltered.data[0]?.equipId, 'EQ-001');

  const ts = await sdk.tckEquipment.querySpindleTempTs({
    primaryKeys: ['EQ-001'],
    maxPoints: 500,
  });
  assert.equal(ts.series?.[0]?.points?.length, 3, 'Expected 3 spindle temperature points');
  // #endregion ts-timeseries-geo

  // #region ts-function-dmn
  // 5. Functions on Objects (instance & repository calls with auto-unwrapped output) + DMN guardrail
  const riskParams: CalcEquipmentRiskScoreParams = { windowHours: 24 };
  const riskOut: CalcEquipmentRiskScoreOutput = await equip.calcEquipmentRiskScore(riskParams);
  assert.equal(riskOut.level, 'HIGH');
  assert.ok((riskOut.riskScore ?? 0) >= 0.8);

  const repoRisk = await sdk.tckEquipment.calcEquipmentRiskScore('EQ-001', { windowHours: 24 });
  assert.equal(repoRisk.level, 'HIGH');
  assert.ok((repoRisk.riskScore ?? 0) >= 0.8);

  const dmnRes = await sdk.decision.evaluate<{ verdict?: string }>('equip_overheat_guard', {
    input: { spindleTempC: 82.0 },
  });
  assert.equal(dmnRes.verdict, 'BLOCK');
  // #endregion ts-function-dmn

  // #region ts-dx-stream-searcharound
  // 5b. Lazy streaming pagination (iterate), collection-level searchAround & live schema drift verification
  const streamedIds: string[] = [];
  for await (const item of sdk.tckEquipment.query().iterate(1)) {
    streamedIds.push(item.equipId);
  }
  assert.equal(streamedIds.length, 2, 'Expected iterate(1) to lazily visit all 2 baseline equipment records');

  const highOrdersPage = await (
    await sdk.tckEquipment
      .query()
      .where({ status: { $eq: 'RUNNING' } })
      .searchAroundEquipmentWorkOrders()
  )
    .where({ severity: { $eq: 'HIGH' } })
    .execute();
  assert.equal(highOrdersPage.total, 1);
  assert.equal(highOrdersPage.data[0]?.woId, 'WO-1001');

  const schemaCheck = await sdk.verifySchema();
  assert.equal(schemaCheck.matches, true, 'Expected live schema fingerprint to match generated SDK');
  // #endregion ts-dx-stream-searcharound

  // #region ts-write-crud-batch
  // 6. Direct Governed CRUD, Sparse Update, Upsert, Atomic & Partial Batch Write, Link/Unlink & Write Guards
  const createInput: TckEquipmentCreateInput = {
    equipId: 'EQ-TS-W1',
    equipName: 'TS 写回测试设备 W1',
    status: 'RUNNING',
    lineNo: 3,
    oeePct: 86.0,
  };
  await sdk.tckEquipment.create(createInput, { idempotencyKey: 'ts-write-create-w1' });
  const createdW1 = await sdk.tckEquipment.get('EQ-TS-W1');
  assert.equal(createdW1.equipId, 'EQ-TS-W1');
  assert.equal(createdW1.equipName, 'TS 写回测试设备 W1');

  const updatePatch: TckEquipmentUpdateInput = { status: 'IDLE', oeePct: 82.5 };
  await sdk.tckEquipment.update('EQ-TS-W1', updatePatch, { idempotencyKey: 'ts-write-update-w1' });
  const updatedW1 = await sdk.tckEquipment.get('EQ-TS-W1');
  assert.equal(updatedW1.status, 'IDLE');
  assert.equal(updatedW1.oeePct, 82.5);
  assert.equal(updatedW1.equipName, 'TS 写回测试设备 W1', 'Expected untouched equipName to be preserved');

  const upsertInput: TckEquipmentUpsertInput = {
    equipId: 'EQ-TS-W1',
    equipName: 'TS 写回测试设备 W1',
    status: 'RUNNING',
    oeePct: 89.0,
  };
  const upsertedW1 = await sdk.tckEquipment.upsert(upsertInput, { idempotencyKey: 'ts-write-upsert-w1' });
  assert.equal(upsertedW1.oeePct, 89.0);

  const atomicBatch = await sdk.tckEquipment.batchUpsert(
    [
      { equipId: 'EQ-TS-W2', equipName: 'TS 批量设备 W2', status: 'RUNNING', oeePct: 87.0 },
      { equipId: 'EQ-TS-W3', equipName: 'TS 批量设备 W3', status: 'IDLE', oeePct: 79.5 },
    ],
    { atomic: true, idempotencyKey: 'ts-write-batch-upsert' },
  );
  assert.equal(atomicBatch.succeededCount, 2);
  assert.equal(atomicBatch.failedCount, 0);

  const partialBatch = await sdk.tckEquipment.batchWrite({
    mode: 'UPSERT',
    atomic: false,
    items: [
      {
        primaryKeyValue: 'EQ-TS-W4',
        propertiesByPropertyApiName: {
          equip_id: 'EQ-TS-W4',
          equip_name: 'TS 局部成功设备 W4',
          status: 'RUNNING',
          oee_pct: 84.0,
        },
      },
      {
        primaryKeyValue: 'EQ-TS-W5',
        propertiesByPropertyApiName: {
          equip_id: 'EQ-TS-W5',
          equip_name: 'TS 越界设备 W5',
          oee_pct: 150,
        },
      },
    ],
  });
  assert.equal(partialBatch.succeededCount, 1);
  assert.equal(partialBatch.failedCount, 1);

  await sdk.tckEquipment.linkEquipmentWorkOrders('EQ-TS-W1', 'WO-TS-W1');
  const linkedW1 = await (await sdk.tckEquipment.get('EQ-TS-W1')).equipmentWorkOrders().load();
  assert.ok(
    linkedW1.data.some((o) => o.woId === 'WO-TS-W1'),
    'Expected WO-TS-W1 to appear in traverse after link',
  );
  await sdk.tckEquipment.unlinkEquipmentWorkOrders('EQ-TS-W1', 'WO-TS-W1');
  const afterUnlinkW1 = await (await sdk.tckEquipment.get('EQ-TS-W1')).equipmentWorkOrders().load();
  assert.equal(afterUnlinkW1.data.length, 0);

  // Governance write guards: read-only derived property (400) & read-only role write denial (403)
  let readOnlyGuardStatus: number | undefined;
  try {
    await sdk.repository('tck_equipment').create({
      equip_id: 'EQ-TS-RO',
      equip_name: 'Readonly Guard',
      health_grade: 'A',
    });
  } catch (err) {
    if (err instanceof OntologyRuntimeError) {
      readOnlyGuardStatus = err.status;
    }
  }
  assert.equal(readOnlyGuardStatus, 400, 'Expected raw write to read-only health_grade to fail with 400');

  const memberWriteSdk = new OntologySdk({
    baseUrl,
    authToken: memberToken,
    workspaceId,
    tenantId,
  });
  let memberWriteStatus: number | undefined;
  try {
    await memberWriteSdk.tckEquipment.create({
      equipId: 'EQ-TS-DENY',
      equipName: 'Denied Member Write',
    });
  } catch (err) {
    if (err instanceof OntologyRuntimeError) {
      memberWriteStatus = err.status;
    }
  }
  assert.equal(memberWriteStatus, 403, 'Expected member-token write to fail with 403');

  // Clean up all temporary write records so baseline dataset stays spotless
  const cleanedBatch = await sdk.tckEquipment.batchDelete(['EQ-TS-W2', 'EQ-TS-W3', 'EQ-TS-W4'], {
    atomic: true,
  });
  assert.equal(cleanedBatch.succeededCount, 3);
  await sdk.tckEquipment.delete('EQ-TS-W1');
  // #endregion ts-write-crud-batch

  // #region ts-action-2pc
  // 7. Governed Action full 2PC lifecycle with generated TckEquipmentDispatchMaintenanceInput (Decimal budget_limit_cny)
  const actionOpts = {
    objectTypeName: 'tck_equipment',
    onObject: { objectTypeName: 'tck_equipment', primaryKey: 'EQ-002' },
    idempotencyKey: 'ts-quickstart-001',
  };
  const dispatchInput: TckEquipmentDispatchMaintenanceInput = {
    priority: 'HIGH',
    reason: 'Quickstart typed maintenance dispatch',
    budget_limit_cny: '5000.00',
  };
  const valRes = await sdk.action.validate<{ dispatched?: boolean; workOrderId?: string }, TckEquipmentDispatchMaintenanceInput>(
    'dispatch_maintenance',
    dispatchInput,
    actionOpts,
  );
  assert.equal(valRes.success, true);

  const dryRes = await sdk.action.dryRun<{ dispatched?: boolean; workOrderId?: string }, TckEquipmentDispatchMaintenanceInput>(
    'dispatch_maintenance',
    dispatchInput,
    actionOpts,
  );
  assert.equal(dryRes.status, 'DRY_RUN');

  const execRes = await sdk.action.execute<{ dispatched?: boolean; workOrderId?: string }, TckEquipmentDispatchMaintenanceInput>(
    'dispatch_maintenance',
    dispatchInput,
    actionOpts,
  );
  assert.equal(execRes.success, true);
  assert.equal(execRes.status, 'SUCCESS');
  assert.equal(execRes.data?.dispatched, true);

  const staged = await sdk.action.stage<{ dispatched?: boolean; workOrderId?: string }, TckEquipmentDispatchMaintenanceInput>(
    'dispatch_maintenance',
    { priority: 'MEDIUM', reason: '2PC stage -> commit demo', budget_limit_cny: '5000.00' },
    { ...actionOpts, idempotencyKey: 'ts-quickstart-2pc-commit' },
  );
  assert.equal(staged.status, 'STAGED');
  const committed = await sdk.action.commit(String(staged.runId));
  assert.equal(committed.status, 'COMMITTED');

  const stagedForRollback = await sdk.action.stage<{ dispatched?: boolean; workOrderId?: string }, TckEquipmentDispatchMaintenanceInput>(
    'dispatch_maintenance',
    { priority: 'LOW', reason: '2PC stage -> rollback demo', budget_limit_cny: '2500.00' },
    { ...actionOpts, idempotencyKey: 'ts-quickstart-2pc-rollback' },
  );
  const rolledBack = await sdk.action.rollback(String(stagedForRollback.runId));
  assert.equal(rolledBack.status, 'ROLLED_BACK');

  let caughtConflict = false;
  try {
    await sdk.action.execute(
      'dispatch_maintenance',
      { forceConflict: true },
      { ...actionOpts, idempotencyKey: 'ts-quickstart-conflict' },
    );
  } catch {
    caughtConflict = true;
  }
  assert.equal(caughtConflict, true, 'Expected 409 conflict to throw');
  // #endregion ts-action-2pc

  // #region ts-action-plan-media
  // 8. MULTI_INSTANCE Action, Composite ActionPlan 2PC & 3-Step Media Upload/Unbind
  const batchStatusInput: TckEquipmentBatchMarkStatusInput = { target_status: 'IDLE' };
  const valBatch = await sdk.tckEquipment.validateBatchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
    idempotencyKey: 'ts-batch-status-val',
  });
  assert.equal(valBatch.success, true);

  const dryBatch = await sdk.tckEquipment.dryRunBatchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
    idempotencyKey: 'ts-batch-status-dry',
  });
  assert.equal(dryBatch.status, 'DRY_RUN');

  const execBatch = await sdk.tckEquipment.batchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
    idempotencyKey: 'ts-batch-status-exec',
  });
  assert.equal(execBatch.success, true);
  assert.equal(execBatch.status, 'SUCCESS');

  const stagedPlan = await sdk.action.stagePlan({
    planName: 'ts-preventive-plan',
    idempotencyKey: 'ts-plan-commit-001',
    actions: [
      {
        objectName: 'tck_equipment',
        actionName: 'dispatch_maintenance',
        primaryKeyValue: 'EQ-001',
        input: { priority: 'MEDIUM', reason: 'TS ActionPlan step 1', budget_limit_cny: '3000.00' },
      },
      {
        objectName: 'tck_equipment',
        actionName: 'batch_mark_status',
        primaryKeyValues: ['EQ-001', 'EQ-002'],
        input: { target_status: 'IDLE' },
      },
    ],
  });
  assert.equal(stagedPlan.status, 'STAGED');
  assert.ok(stagedPlan.stageId, 'Expected stageId from stagePlan');
  const committedPlan = await sdk.action.commitPlan(String(stagedPlan.stageId));
  assert.equal(committedPlan.status, 'COMMITTED');

  const stagedRollbackPlan = await sdk.action.stagePlan({
    planName: 'ts-rollback-plan',
    idempotencyKey: 'ts-plan-rollback-001',
    actions: [
      {
        objectName: 'tck_equipment',
        actionName: 'dispatch_maintenance',
        primaryKeyValue: 'EQ-002',
        input: { priority: 'LOW', reason: 'TS ActionPlan rollback demo', budget_limit_cny: '1500.00' },
      },
    ],
  });
  const rolledBackPlan = await sdk.action.rollbackPlan(String(stagedRollbackPlan.stageId), 'demo rollback');
  assert.equal(rolledBackPlan.status, 'ROLLED_BACK');

  const uploadedAsset = await sdk.media.upload({
    objectName: 'tck_equipment',
    objectPk: 'EQ-001',
    propertyApiName: 'manual_doc',
    fileName: 'ts-check.txt',
    content: new TextEncoder().encode('TS media check'),
    mimeType: 'text/plain',
  });
  assert.ok(uploadedAsset.assetId, 'Expected assetId from 3-step media upload');
  assert.ok(uploadedAsset.bindingId, 'Expected bindingId from 3-step media upload');
  await sdk.media.unbind('tck_equipment', 'EQ-001', String(uploadedAsset.bindingId));
  // #endregion ts-action-plan-media

  // #region ts-security-cls
  // 9. 3-PII CLS masking check (WS_MEMBER) & 403 cross-tenant isolation check (Tenant B)
  const memberSdk = new OntologySdk({
    baseUrl,
    authToken: memberToken,
    workspaceId,
    tenantId,
  });
  const maskedPage = await memberSdk.tckEquipment.query().limit(5).execute();
  const maskedEquip = maskedPage.data[0];
  assert.ok(maskedEquip, 'Expected masked equipment row');
  assert.equal(maskedPage.maskedProperties?.owner_phone, 'MASK');
  assert.equal(maskedPage.maskedProperties?.owner_email, 'MASK');
  assert.equal(maskedPage.maskedProperties?.operator_id_card, 'REDACT');
  assert.equal(maskedEquip.ownerPhone, '***');
  assert.equal(maskedEquip.ownerEmail, '***');
  assert.equal(maskedEquip.operatorIdCard, '***');

  const tenantBSdk = new OntologySdk({
    baseUrl,
    authToken: tenantBToken,
    workspaceId,
    tenantId: 'tenant-2',
  });
  let caughtForbidden = false;
  try {
    await tenantBSdk.tckEquipment.query().limit(5).execute();
  } catch {
    caughtForbidden = true;
  }
  assert.equal(caughtForbidden, true, 'Expected cross-tenant request to fail with 403');
  // #endregion ts-security-cls

  console.log(
    JSON.stringify({
      ok: true,
      spAuthOk: true,
      valueTypeCount: Object.keys(VALUE_TYPE_META).length,
      matchedTotal: page.total,
      linkedOrders: linkedOrders.data.length,
      avgOeePct: metric.value,
      tsPoints: ts.series?.[0]?.points?.length ?? 0,
      riskLevel: riskOut.level,
      repoRiskLevel: repoRisk.level,
      streamedCount: streamedIds.length,
      searchAroundWoId: highOrdersPage.data[0]?.woId,
      schemaMatched: schemaCheck.matches,
      dmnVerdict: dmnRes.verdict,
      crudPreservedName: updatedW1.equipName,
      partialBatchSummary: { succeeded: partialBatch.succeededCount, failed: partialBatch.failedCount },
      writeGuards: { readOnlyStatus: readOnlyGuardStatus, memberWriteStatus },
      actionRunId: execRes.runId,
      committedStatus: committed.status,
      rolledBackStatus: rolledBack.status,
      batchActionStatus: execBatch.status,
      planCommittedStatus: committedPlan.status,
      planRolledBackStatus: rolledBackPlan.status,
      uploadedAssetId: uploadedAsset.assetId,
      maskedFields: Object.keys(maskedPage.maskedProperties ?? {}).sort(),
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
