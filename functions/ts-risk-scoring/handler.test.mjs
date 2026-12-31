import test from 'node:test';
import assert from 'node:assert/strict';
import { handler } from './handler.mjs';

test('scores healthy running equipment as LOW risk', async () => {
  const res = await handler({
    equipId: 'EQ-001',
    oeePct: 91.5,
    faultCount: 0,
    spindleTempC: 48.2,
  });
  assert.equal(res.equipId, 'EQ-001');
  assert.equal(res.level, 'LOW');
  assert.equal(res.riskScore, 0);
  assert.deepEqual(res.factors, []);
});

test('scores overheating low-OEE equipment as HIGH risk', async () => {
  const res = await handler({
    equipId: 'EQ-002',
    oeePct: 61.2,
    faultCount: 4,
    spindleTempC: 82.0,
  });
  assert.equal(res.equipId, 'EQ-002');
  assert.equal(res.level, 'HIGH');
  assert.equal(res.riskScore, 1);
  assert.ok(res.factors.includes('LOW_OEE'));
  assert.ok(res.factors.includes('OVERHEAT_RISK'));
});

test('rejects missing equipId', async () => {
  await assert.rejects(() => handler({}), /equipId is required/);
});
