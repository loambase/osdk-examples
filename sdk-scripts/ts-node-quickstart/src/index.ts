import assert from 'node:assert/strict';
import {
  OntologySdk,
  TckEquipmentFields,
  TckEquipmentStatusLabels,
  TckWorkOrderSeverityLabels,
  VALUE_TYPE_META,
  type CalcEquipmentRiskScoreInput,
  type CalcEquipmentRiskScoreOutput,
  type TckEquipmentDispatchMaintenanceInput,
} from './generated/index.js';

const baseUrl = process.env.LOAMBASE_BASE_URL || 'http://127.0.0.1:18080';
const token = process.env.LOAMBASE_TOKEN || 'tck-admin-token';
const memberToken = process.env.LOAMBASE_MEMBER_TOKEN || 'member-token';
const tenantBToken = process.env.LOAMBASE_TENANT_B_TOKEN || 'tenant-b-token';
const workspaceId = process.env.LOAMBASE_WORKSPACE_ID || 'ws_tck_standard';
const tenantId = process.env.LOAMBASE_TENANT_ID || 'tenant-1';

async function fetchServicePrincipalToken(endpoint: string): Promise<string> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: 'ts-node-service',
      client_secret: 'demo-secret',
    }),
  });
  assert.equal(res.status, 200, 'Expected OAuth2 client_credentials token response');
  const json = (await res.json()) as { access_token?: string };
  assert.ok(json.access_token, 'Expected access_token from /oauth/token');
  return json.access_token;
}

async function main(): Promise<void> {
  // #region ts-init-query
  // 0. Service Principal OAuth2 client_credentials exchange + generated OntologySdk initialization
  const spToken = await fetchServicePrincipalToken(`${baseUrl}/oauth/token`);
  assert.ok(spToken.length > 0);

  const sdk = new OntologySdk({
    baseUrl,
    authToken: token,
    workspaceId,
    tenantId,
  });

  // Verify ALL 17 semantic ValueTypes in generated VALUE_TYPE_META (15 system + 2 custom)
  assert.equal(Object.keys(VALUE_TYPE_META).length, 17);
  assert.equal(VALUE_TYPE_META['mfg.torque_nm']?.unitSymbol, 'N·m');
  assert.equal(VALUE_TYPE_META['mfg.torque_nm']?.unitDimension, 'TORQUE');
  assert.equal(VALUE_TYPE_META['mfg.work_order_severity']?.polarity, 'LOWER_IS_BETTER');
  assert.equal(VALUE_TYPE_META['sys.currency_cny']?.unitSymbol, '¥');
  assert.equal(VALUE_TYPE_META['sys.currency_usd']?.unitSymbol, '$');

  // 1. Strongly-typed filtered & sorted query via generated sdk.tckEquipment repository
  const page = await sdk.tckEquipment
    .query()
    .where(TckEquipmentFields.status, 'eq', 'RUNNING')
    .where(TckEquipmentFields.oeePct, 'gte', 80)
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

  // Extended string filter operator: ilike
  const ilikePage = await sdk.tckEquipment
    .query()
    .where(TckEquipmentFields.equipName, 'ilike', '%龙门%')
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
  // 4. Extended spatial & time-series filter operators (geoBbox + tsAggCompare) + Time-Series curve
  const geoFiltered = await sdk.tckEquipment
    .query()
    .where(TckEquipmentFields.locationPoint, 'geoBbox', [114.3, 30.59, 114.31, 30.595])
    .execute();
  assert.equal(geoFiltered.total, 1);
  assert.equal(geoFiltered.data[0]?.equipId, 'EQ-001');

  const tsFiltered = await sdk.tckEquipment
    .query()
    .where(TckEquipmentFields.spindleTempTs, 'tsAggCompare', { agg: 'MAX', op: 'GTE', threshold: 50 })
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
  // 5. Strongly-typed Hosted Function execution & Decision Model (DMN) guardrail evaluation
  const riskInput: CalcEquipmentRiskScoreInput = { equipId: 'EQ-001', windowHours: 24 };
  const fnRes = await sdk.functions.calcEquipmentRiskScore.execute(riskInput);
  const fnEnvelope = fnRes.result as CalcEquipmentRiskScoreOutput & {
    status?: string;
    output?: CalcEquipmentRiskScoreOutput;
  };
  const riskOut: CalcEquipmentRiskScoreOutput = fnEnvelope.output ?? fnEnvelope;
  assert.equal(riskOut.level, 'HIGH');
  assert.ok((riskOut.riskScore ?? 0) >= 0.8);

  const dmnRes = await sdk.decision.evaluate<{ verdict?: string }>('equip_overheat_guard', {
    input: { spindleTempC: 82.0 },
  });
  assert.equal(dmnRes.verdict, 'BLOCK');
  // #endregion ts-function-dmn

  // #region ts-action-2pc
  // 6. Governed Action full 2PC lifecycle with generated TckEquipmentDispatchMaintenanceInput (Decimal budget_limit_cny)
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

  // #region ts-security-cls
  // 7. 3-PII CLS masking check (WS_MEMBER) & 403 cross-tenant isolation check (Tenant B)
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
      dmnVerdict: dmnRes.verdict,
      actionRunId: execRes.runId,
      committedStatus: committed.status,
      rolledBackStatus: rolledBack.status,
      maskedFields: Object.keys(maskedPage.maskedProperties ?? {}).sort(),
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
