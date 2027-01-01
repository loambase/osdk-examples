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
const tokenUrl = process.env.LOAMBASE_TOKEN_URL || `${baseUrl}/api/v1/iam/oauth/token`;
const adminToken = process.env.LOAMBASE_TOKEN || '';
const memberToken = process.env.LOAMBASE_MEMBER_TOKEN || 'member-token';
const tenantBToken = process.env.LOAMBASE_TENANT_B_TOKEN || 'tenant-b-token';
const workspaceId = process.env.LOAMBASE_WORKSPACE_ID || 'ws_tck_standard';
const tenantId = process.env.LOAMBASE_TENANT_ID || 'tenant-1';
const tenantBId = process.env.LOAMBASE_TENANT_B_ID || 'tenant-2';
const runTag = process.env.LOAMBASE_RUN_TAG || Date.now().toString(36);

function isActionSuccessStatus(status: string | undefined): boolean {
  return status === 'SUCCESS' || status === 'SUCCEEDED' || status === 'COMMITTED';
}

async function restoreBaselineEquipment(sdk: OntologySdk): Promise<void> {
  await sdk.tckEquipment.update('EQ-001', {
    status: 'RUNNING',
    notesRich: '<p>主轴高精度校准完成</p>',
  });
  await sdk.tckEquipment.update('EQ-002', {
    status: 'FAULT',
    notesRich: '<p>待换保护镜片</p>',
  });
}

async function main(): Promise<void> {
  // #region ts-init-query
  // 0. Zero-Trust Auth: Service Principal OAuth2 client_credentials (read/compute plane)
  //    + User PAT (write/Action plane, falling back to Service Principal if LOAMBASE_TOKEN is unset)
  const tokenProvider = createServicePrincipalTokenProvider({
    tokenUrl,
    clientId: process.env.LOAMBASE_CLIENT_ID || 'ts-node-service',
    clientSecret: process.env.LOAMBASE_CLIENT_SECRET || 'demo-secret',
    tenantId,
  });

  const spSdk = OntologySdk.fromEnv({
    baseUrl,
    authToken: tokenProvider,
    workspaceId,
    tenantId,
  });
  const sv = await spSdk.verifySchema();
  assert.equal(sv.matches, true, `Schema drift detected: expected=${sv.expectedFingerprint} live=${sv.liveFingerprint}`);
  const spListCheck = await spSdk.tckEquipment.query().limit(5).execute();
  assert.ok(spListCheck.data.length >= 1, 'Expected Service Principal read query to return equipment');

  const sdk = adminToken
    ? OntologySdk.fromEnv({
        baseUrl,
        authToken: adminToken,
        workspaceId,
        tenantId,
      })
    : spSdk;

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
  assert.ok(Math.abs(Number(equip.unitCostCny) - 1250000.75) < 0.001, `Unexpected unitCostCny: ${equip.unitCostCny}`);
  assert.ok(Math.abs(Number(equip.importPriceUsd) - 173611.21) < 0.001, `Unexpected importPriceUsd: ${equip.importPriceUsd}`);
  assert.equal(equip.isCritical, true);
  assert.ok(String(equip.commissionedDate).startsWith('2024-03-15'), `Unexpected commissionedDate: ${equip.commissionedDate}`);
  assert.ok(String(equip.lastHeartbeatAt).startsWith('2026-12-30'), `Unexpected lastHeartbeatAt: ${equip.lastHeartbeatAt}`);
  assert.deepEqual(equip.tags, ['bottleneck', 'cnc-5axis']);
  assert.equal(equip.specPayload?.vendor, 'Shenyang-CNC');
  assert.equal(equip.locationPoint?.type, 'Point');
  assert.deepEqual(equip.locationPoint?.coordinates, [114.3055, 30.5928]);
  assert.equal(equip.safetyZone?.type, 'Polygon');
  // Zero-trust ValueType PII fields: plaintext on mock or auto-masked (e.g. 138****8001) on real backend
  assert.ok(
    typeof equip.ownerPhone === 'string' && equip.ownerPhone.startsWith('138') && equip.ownerPhone.endsWith('8001'),
    `Unexpected ownerPhone: ${equip.ownerPhone}`,
  );
  assert.ok(
    typeof equip.ownerEmail === 'string' && equip.ownerEmail.includes('@example.com'),
    `Unexpected ownerEmail: ${equip.ownerEmail}`,
  );
  assert.ok(
    typeof equip.operatorIdCard === 'string' && equip.operatorIdCard.startsWith('4201') && equip.operatorIdCard.endsWith('1234'),
    `Unexpected operatorIdCard: ${equip.operatorIdCard}`,
  );
  assert.equal(equip.twinPortalUrl, 'https://twin.example.com/equip/EQ-001');

  // Verify MEDIA_REF (manual_doc) & MEDIA_LIST (inspection_photos) via governed Media API
  const boundMedia = await sdk.media.list('tck_equipment', 'EQ-001');
  assert.ok(boundMedia.length >= 1, 'Expected governed media bindings on EQ-001');
  const hasManualBinding = boundMedia.some((m) => m.propertyApiName === TckEquipmentFields.manualDoc);
  const photoBindingCount = boundMedia.filter((m) => m.propertyApiName === TckEquipmentFields.inspectionPhotos).length;
  assert.ok(hasManualBinding || Boolean(equip.manualDoc), 'Expected manual_doc MEDIA_REF binding on EQ-001');
  assert.ok(
    photoBindingCount >= 2 || (Array.isArray(equip.inspectionPhotos) && equip.inspectionPhotos.length >= 2),
    'Expected >= 2 inspection_photos MEDIA_LIST assets on EQ-001',
  );

  // Extended string & ARRAY filter operators via typed $where: $ilike + $contains
  const ilikePage = await sdk.tckEquipment
    .query()
    .where({
      equipName: { $ilike: '%龙门%' },
      tags: { $contains: 'cnc-5axis' },
    })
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
  assert.ok(Math.abs(Number(wo.estimatedCost) - 4800.5) < 0.001);
  assert.equal(wo.plannedDurationMin, 90);
  assert.ok(
    typeof wo.assigneeEmail === 'string' && wo.assigneeEmail.includes('@example.com'),
    `Unexpected wo.assigneeEmail: ${wo.assigneeEmail}`,
  );

  // 3. Derived metric evaluation via generated repository method
  const metric = await sdk.tckEquipment.avgOeePct();
  assert.ok(Math.abs(Number(metric.value) - 74.85) < 0.01, `Unexpected avg_oee_pct: ${metric.value}`);
  // #endregion ts-traverse-metric

  // #region ts-timeseries-geo
  // 4. Extended spatial & time-series $where predicates ($geoBbox + $tsHasData + $tsAggCompare) + Time-Series curve
  const geoFiltered = await sdk.tckEquipment
    .query()
    .where({ locationPoint: { $geoBbox: [114.3, 30.59, 114.31, 30.595] } })
    .execute();
  assert.equal(geoFiltered.total, 1);
  assert.equal(geoFiltered.data[0]?.equipId, 'EQ-001');

  const tsFiltered = await sdk.tckEquipment
    .query()
    .where({
      spindleTempTs: {
        $tsHasData: true,
        $tsAggCompare: { agg: 'MAX', op: 'GTE', threshold: 50 },
      },
    })
    .execute();
  assert.equal(tsFiltered.total, 1);
  assert.equal(tsFiltered.data[0]?.equipId, 'EQ-001');

  const ts = await sdk.tckEquipment.querySpindleTempTs({
    primaryKeys: ['EQ-001'],
    startTime: '2026-01-01T00:00:00Z',
    endTime: '2027-01-01T00:00:00Z',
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

  const repoRisk = await spSdk.tckEquipment.calcEquipmentRiskScore('EQ-001', { windowHours: 24 });
  assert.equal(repoRisk.level, 'HIGH');
  assert.ok((repoRisk.riskScore ?? 0) >= 0.8);

  const dmnRes = await sdk.decision.evaluate('equip_overheat_guard', {
    objectId: 'EQ-001',
    evidenceOverrides: { spindleTempC: 82.0 },
  });
  assert.ok(
    dmnRes.verdict === 'BLOCK' || dmnRes.status === 'GATE_SHORT_CIRCUIT' || Boolean(dmnRes.gateTriggered),
    `Expected DMN overheat guardrail block, got ${JSON.stringify(dmnRes)}`,
  );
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
  // 6. Direct Governed CRUD, Duplicate PK (409), ValueType (400), Sparse Update, Upsert,
  //    Atomic Rollback, Partial Batch Write, Link/Unlink & Write Guards
  const pk1 = `EQ-TS-W1-${runTag}`;
  const pk2 = `EQ-TS-W2-${runTag}`;
  const pk3 = `EQ-TS-W3-${runTag}`;
  const pk4 = `EQ-TS-W4-${runTag}`;
  const pk5 = `EQ-TS-W5-${runTag}`;
  const pkAtom = `EQ-TS-ATOM-${runTag}`;
  const woPk = `WO-TS-W1-${runTag}`;

  let updatedEquipName = '';
  let partialSummary = { succeeded: 0, failed: 0 };
  let dupPkStatus: number | undefined;
  let vtViolationStatus: number | undefined;
  let readOnlyGuardStatus: number | undefined;
  let memberWriteStatus: number | undefined;
  let atomicRollbackVerified = false;

  try {
    const createInput: TckEquipmentCreateInput = {
      equipId: pk1,
      equipName: 'TS 写回测试设备 W1',
      status: 'RUNNING',
      lineNo: 3,
      oeePct: 86.0,
      spindleTorqueNm: 350.0,
      unitCostCny: '950000.50',
      isCritical: true,
      commissionedDate: '2025-06-01',
      lastHeartbeatAt: '2026-06-15T10:00:00Z',
      tags: ['ts-crud', 'cnc-5axis'],
      specPayload: { powerKw: 30.5, vendor: 'OSDK-TS-Test' },
      locationPoint: { type: 'Point', coordinates: [114.306, 30.593] },
      safetyZone: {
        type: 'Polygon',
        coordinates: [[[114.3, 30.59], [114.31, 30.59], [114.31, 30.6], [114.3, 30.6], [114.3, 30.59]]],
      },
    };
    await sdk.tckEquipment.create(createInput, { idempotencyKey: `ts-write-create-${pk1}` });
    const createdW1 = await sdk.tckEquipment.get(pk1);
    assert.equal(createdW1.equipId, pk1);
    assert.equal(createdW1.equipName, 'TS 写回测试设备 W1');

    // Duplicate PK create rejected (409)
    try {
      await sdk.tckEquipment.create({ equipId: 'EQ-001', equipName: 'Duplicate PK Guard' });
    } catch (err) {
      if (err instanceof OntologyRuntimeError) dupPkStatus = err.status;
    }
    assert.equal(dupPkStatus, 409, 'Expected duplicate PK create to fail with 409');

    // ValueType constraint violation rejected (400)
    try {
      await sdk.tckEquipment.create({ equipId: `EQ-TS-VT-${runTag}`, equipName: 'ValueType Guard', oeePct: 150 });
    } catch (err) {
      if (err instanceof OntologyRuntimeError) vtViolationStatus = err.status;
    }
    assert.equal(vtViolationStatus, 400, 'Expected oee_pct=150 ValueType violation to fail with 400');

    const updatePatch: TckEquipmentUpdateInput = { status: 'IDLE', oeePct: 82.5 };
    await sdk.tckEquipment.update(pk1, updatePatch, { idempotencyKey: `ts-write-update-${pk1}` });
    const updatedW1 = await sdk.tckEquipment.get(pk1);
    assert.equal(updatedW1.status, 'IDLE');
    assert.equal(updatedW1.oeePct, 82.5);
    assert.equal(updatedW1.equipName, 'TS 写回测试设备 W1', 'Expected untouched equipName to be preserved');
    updatedEquipName = updatedW1.equipName;

    const upsertInput: TckEquipmentUpsertInput = {
      equipId: pk1,
      equipName: 'TS 写回测试设备 W1',
      status: 'RUNNING',
      oeePct: 89.0,
    };
    const upsertedW1 = await sdk.tckEquipment.upsert(upsertInput, { idempotencyKey: `ts-write-upsert-${pk1}` });
    assert.equal(upsertedW1.oeePct, 89.0);

    const atomicBatch = await sdk.tckEquipment.batchUpsert(
      [
        { equipId: pk2, equipName: 'TS 批量设备 W2', status: 'RUNNING', oeePct: 87.0 },
        { equipId: pk3, equipName: 'TS 批量设备 W3', status: 'IDLE', oeePct: 79.5 },
      ],
      { atomic: true, idempotencyKey: `ts-write-batch-upsert-${runTag}` },
    );
    assert.equal(atomicBatch.succeededCount, 2);
    assert.equal(atomicBatch.failedCount, 0);

    // Atomic batch rollback proof: valid item 0 + duplicate PK EQ-001 item 1 -> must fail AND roll back item 0
    let atomicRollbackStatus: number | undefined;
    try {
      await sdk.tckEquipment.batchWrite({
        mode: 'CREATE',
        atomic: true,
        items: [
          {
            primaryKeyValue: pkAtom,
            propertiesByPropertyApiName: {
              equip_id: pkAtom,
              equip_name: 'TS Atomic Rollback Probe',
              status: 'RUNNING',
              oee_pct: 85.0,
            },
          },
          {
            primaryKeyValue: 'EQ-001',
            propertiesByPropertyApiName: {
              equip_id: 'EQ-001',
              equip_name: 'Duplicate EQ-001 Triggers Rollback',
              status: 'RUNNING',
              oee_pct: 80.0,
            },
          },
        ],
      });
    } catch (err) {
      if (err instanceof OntologyRuntimeError) atomicRollbackStatus = err.status;
    }
    assert.ok(atomicRollbackStatus === 409 || atomicRollbackStatus === 400, `Expected atomic batch failure 409/400, got ${atomicRollbackStatus}`);
    const atomCheck = await sdk.tckEquipment.query().where({ equipId: { $eq: pkAtom } }).execute();
    assert.equal(atomCheck.data.length, 0, 'Expected atomic batch rollback to leave 0 rows for item 0');
    atomicRollbackVerified = true;

    const partialBatch = await sdk.tckEquipment.batchWrite({
      mode: 'UPSERT',
      atomic: false,
      items: [
        {
          primaryKeyValue: pk4,
          propertiesByPropertyApiName: {
            equip_id: pk4,
            equip_name: 'TS 局部成功设备 W4',
            status: 'RUNNING',
            oee_pct: 84.0,
          },
        },
        {
          primaryKeyValue: pk5,
          propertiesByPropertyApiName: {
            equip_id: pk5,
            equip_name: 'TS 越界设备 W5',
            oee_pct: 150,
          },
        },
      ],
    });
    assert.equal(partialBatch.succeededCount, 1);
    assert.equal(partialBatch.failedCount, 1);
    partialSummary = { succeeded: partialBatch.succeededCount, failed: partialBatch.failedCount };

    // Create target tck_work_order before link -> traverse -> unlink -> delete
    await sdk.tckWorkOrder.create({
      woId: woPk,
      equipId: pk1,
      severity: 'HIGH',
      estimatedCost: '1200.00',
      plannedDurationMin: 60.0,
      assigneeEmail: 'ops@example.com',
    });
    await sdk.tckEquipment.linkEquipmentWorkOrders(pk1, woPk);
    const linkedW1 = await (await sdk.tckEquipment.get(pk1)).equipmentWorkOrders().load();
    assert.ok(
      linkedW1.data.some((o) => o.woId === woPk),
      `Expected ${woPk} to appear in traverse after link`,
    );
    await sdk.tckEquipment.unlinkEquipmentWorkOrders(pk1, woPk);
    await sdk.tckWorkOrder.delete(woPk);
    const afterUnlinkW1 = await (await sdk.tckEquipment.get(pk1)).equipmentWorkOrders().load();
    assert.equal(afterUnlinkW1.data.length, 0);

    // Governance write guards: read-only derived property (400) & read-only role write denial (403)
    try {
      await sdk.repository('tck_equipment').create({
        equip_id: `EQ-TS-RO-${runTag}`,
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
    try {
      await memberWriteSdk.tckEquipment.create({
        equipId: `EQ-TS-DENY-${runTag}`,
        equipName: 'Denied Member Write',
      });
    } catch (err) {
      if (err instanceof OntologyRuntimeError) {
        memberWriteStatus = err.status;
      }
    }
    assert.equal(memberWriteStatus, 403, 'Expected member-token write to fail with 403');
  } finally {
    await sdk.tckWorkOrder.delete(woPk).catch(() => {});
    await sdk.tckEquipment.batchDelete([pk2, pk3, pk4, pkAtom], { atomic: true }).catch(() => {});
    await sdk.tckEquipment.delete(pk1).catch(() => {});
  }
  // #endregion ts-write-crud-batch

  // #region ts-action-2pc
  // 7. Governed Action full 2PC lifecycle, Idempotency-Key 409 conflict, MULTI_INSTANCE & ActionPlan
  const execIdemKey = `ts-quickstart-${runTag}`;
  const actionOpts = {
    objectTypeName: 'tck_equipment',
    onObject: { objectTypeName: 'tck_equipment', primaryKey: 'EQ-002' },
    idempotencyKey: execIdemKey,
  };
  const dispatchInput: TckEquipmentDispatchMaintenanceInput = {
    priority: 'HIGH',
    reason: 'Quickstart typed maintenance dispatch',
    budget_limit_cny: '5000.00',
  };

  let actionRunId: string | undefined;
  let committedStatus: string | undefined;
  let rolledBackStatus: string | undefined;
  let batchActionStatus: string | undefined;
  let planCommittedStatus: string | undefined;
  let planRolledBackStatus: string | undefined;

  try {
    const valRes = await sdk.action.validate<unknown, TckEquipmentDispatchMaintenanceInput>(
      'dispatch_maintenance',
      dispatchInput,
      actionOpts,
    );
    assert.equal(valRes.success, true);

    const dryRes = await sdk.action.dryRun<unknown, TckEquipmentDispatchMaintenanceInput>(
      'dispatch_maintenance',
      dispatchInput,
      actionOpts,
    );
    assert.equal(dryRes.status, 'DRY_RUN');

    const execRes = await sdk.action.execute<unknown, TckEquipmentDispatchMaintenanceInput>(
      'dispatch_maintenance',
      dispatchInput,
      actionOpts,
    );
    assert.equal(execRes.success, true);
    assert.ok(isActionSuccessStatus(execRes.status), `Unexpected execute status: ${execRes.status}`);
    assert.ok(execRes.runId, 'Expected non-empty action runId');
    actionRunId = String(execRes.runId);
    const runStatus = await sdk.action.getRunStatus(actionRunId);
    assert.ok(isActionSuccessStatus(runStatus.status), `Unexpected runStatus: ${runStatus.status}`);

    // 409 Idempotency-Key conflict: re-sending same idempotencyKey with different payload must throw 409
    let conflictStatus: number | undefined;
    try {
      await sdk.action.execute<unknown, TckEquipmentDispatchMaintenanceInput>(
        'dispatch_maintenance',
        { priority: 'LOW', reason: 'Conflicting payload on same idempotency key', budget_limit_cny: '1000.00' },
        { ...actionOpts, idempotencyKey: execIdemKey },
      );
    } catch (err) {
      if (err instanceof OntologyRuntimeError) conflictStatus = err.status;
    }
    assert.equal(conflictStatus, 409, `Expected 409 Idempotency-Key conflict, got ${conflictStatus}`);

    const staged = await sdk.action.stage<unknown, TckEquipmentDispatchMaintenanceInput>(
      'dispatch_maintenance',
      { priority: 'MEDIUM', reason: '2PC stage -> commit demo', budget_limit_cny: '5000.00' },
      { ...actionOpts, idempotencyKey: `ts-quickstart-2pc-commit-${runTag}` },
    );
    assert.equal(staged.status, 'STAGED');
    const committed = await sdk.action.commit(String(staged.runId));
    assert.equal(committed.status, 'COMMITTED');
    committedStatus = committed.status;

    const stagedForRollback = await sdk.action.stage<unknown, TckEquipmentDispatchMaintenanceInput>(
      'dispatch_maintenance',
      { priority: 'LOW', reason: '2PC stage -> rollback demo', budget_limit_cny: '2500.00' },
      { ...actionOpts, idempotencyKey: `ts-quickstart-2pc-rollback-${runTag}` },
    );
    const rolledBack = await sdk.action.rollback(String(stagedForRollback.runId));
    assert.equal(rolledBack.status, 'ROLLED_BACK');
    rolledBackStatus = rolledBack.status;
    // #endregion ts-action-2pc

    // #region ts-action-plan-media
    // 8. MULTI_INSTANCE Action, Composite ActionPlan 2PC & 3-Step Media Upload/Unbind
    const batchStatusInput: TckEquipmentBatchMarkStatusInput = { target_status: 'IDLE' };
    const valBatch = await sdk.tckEquipment.validateBatchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
      idempotencyKey: `ts-batch-status-val-${runTag}`,
    });
    assert.equal(valBatch.success, true);

    const dryBatch = await sdk.tckEquipment.dryRunBatchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
      idempotencyKey: `ts-batch-status-dry-${runTag}`,
    });
    assert.equal(dryBatch.status, 'DRY_RUN');

    const execBatch = await sdk.tckEquipment.batchMarkStatus(['EQ-001', 'EQ-002'], batchStatusInput, {
      idempotencyKey: `ts-batch-status-exec-${runTag}`,
    });
    assert.equal(execBatch.success, true);
    assert.ok(isActionSuccessStatus(execBatch.status), `Unexpected batch status: ${execBatch.status}`);
    batchActionStatus = execBatch.status;
    // Immediately restore EQ-001/EQ-002 so baseline state remains intact
    await restoreBaselineEquipment(sdk);

    const stagedPlan = await sdk.action.stagePlan({
      planName: 'ts-preventive-plan',
      idempotencyKey: `ts-plan-commit-${runTag}`,
      actions: [
        {
          objectName: 'tck_equipment',
          actionName: 'dispatch_maintenance',
          primaryKeyValue: 'EQ-002',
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
    planCommittedStatus = committedPlan.status;
    await restoreBaselineEquipment(sdk);

    const stagedRollbackPlan = await sdk.action.stagePlan({
      planName: 'ts-rollback-plan',
      idempotencyKey: `ts-plan-rollback-${runTag}`,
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
    planRolledBackStatus = rolledBackPlan.status;
  } finally {
    await restoreBaselineEquipment(sdk);
  }

  // Upload & unbind temp media on EQ-002 so EQ-001's seeded manual_doc binding remains untouched
  const uploadedAsset = await sdk.media.upload({
    objectName: 'tck_equipment',
    objectPk: 'EQ-002',
    propertyApiName: 'manual_doc',
    fileName: `ts-check-${runTag}.txt`,
    content: new TextEncoder().encode(`TS media check ${runTag}`),
    mimeType: 'text/plain',
    syncIndex: false,
  });
  assert.ok(uploadedAsset.assetId, 'Expected assetId from 3-step media upload');
  if (uploadedAsset.bindingId) {
    await sdk.media.unbind('tck_equipment', 'EQ-002', String(uploadedAsset.bindingId));
  }
  // #endregion ts-action-plan-media

  // #region ts-security-cls
  // 9. WS_MEMBER RLS + 3-PII CLS masking check & 403 cross-tenant isolation check (Tenant B)
  const memberSdk = new OntologySdk({
    baseUrl,
    authToken: memberToken,
    workspaceId,
    tenantId,
  });
  const maskedPage = await memberSdk.tckEquipment.query().limit(5).execute();
  assert.equal(maskedPage.total, 1, 'Expected WS_MEMBER RLS to return only 1 RUNNING row');
  assert.equal(maskedPage.data.length, 1);
  const maskedEquip = maskedPage.data[0]!;
  assert.equal(maskedEquip.equipId, 'EQ-001');
  assert.equal(maskedEquip.status, 'RUNNING');
  assert.ok(Boolean(maskedPage.maskedProperties?.owner_phone), 'Expected owner_phone in maskedProperties');
  assert.ok(Boolean(maskedPage.maskedProperties?.owner_email), 'Expected owner_email in maskedProperties');
  assert.ok(Boolean(maskedPage.maskedProperties?.operator_id_card), 'Expected operator_id_card in maskedProperties');
  assert.ok(
    Boolean(maskedEquip.ownerPhone) && maskedEquip.ownerPhone !== '13800138001' && maskedEquip.ownerPhone !== 'NaN',
    `Expected masked owner_phone, got ${maskedEquip.ownerPhone}`,
  );
  assert.ok(
    Boolean(maskedEquip.ownerEmail) && maskedEquip.ownerEmail !== 'lead.a1@example.com' && maskedEquip.ownerEmail !== 'NaN',
    `Expected masked owner_email, got ${maskedEquip.ownerEmail}`,
  );
  assert.ok(
    Boolean(maskedEquip.operatorIdCard) && maskedEquip.operatorIdCard !== '420106199001011234' && maskedEquip.operatorIdCard !== 'NaN',
    `Expected masked operator_id_card, got ${maskedEquip.operatorIdCard}`,
  );

  const tenantBSdk = new OntologySdk({
    baseUrl,
    authToken: tenantBToken,
    workspaceId,
    tenantId: tenantBId,
  });
  let caughtForbidden = false;
  try {
    await tenantBSdk.tckEquipment.query().limit(5).execute();
  } catch (err) {
    caughtForbidden = err instanceof OntologyRuntimeError ? err.status === 403 : true;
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
      dmnVerdict: dmnRes.verdict ?? dmnRes.status,
      crudPreservedName: updatedEquipName,
      atomicRollbackVerified,
      partialBatchSummary: partialSummary,
      writeGuards: { dupPkStatus, vtViolationStatus, readOnlyStatus: readOnlyGuardStatus, memberWriteStatus },
      actionRunId,
      committedStatus,
      rolledBackStatus,
      batchActionStatus,
      planCommittedStatus,
      planRolledBackStatus,
      uploadedAssetId: uploadedAsset.assetId,
      maskedFields: Object.keys(maskedPage.maskedProperties ?? {}).sort(),
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
