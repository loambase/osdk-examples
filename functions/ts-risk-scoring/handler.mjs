/**
 * Hosted TypeScript/ESM Ontology Function: deterministic equipment risk scoring.
 * Runs inside the Loambase isolated sandbox (zero direct DB access or parent env).
 */
export async function handler(input, manifest) {
  const equipId = String(input?.equipId ?? '').trim();
  if (!equipId) {
    throw new Error('equipId is required');
  }

  const oeePct = Number.isFinite(Number(input?.oeePct)) ? Number(input.oeePct) : 85;
  const faultCount = Number.isFinite(Number(input?.faultCount)) ? Math.max(0, Number(input.faultCount)) : 0;
  const spindleTempC = Number.isFinite(Number(input?.spindleTempC)) ? Number(input.spindleTempC) : 45;

  const factors = [];
  let score = 0;

  if (oeePct < 70) {
    score += 0.45;
    factors.push('LOW_OEE');
  } else if (oeePct < 85) {
    score += 0.2;
    factors.push('MODERATE_OEE');
  }

  if (faultCount >= 3) {
    score += 0.35;
    factors.push('FREQUENT_FAULTS');
  } else if (faultCount > 0) {
    score += 0.15;
    factors.push('RECENT_FAULT');
  }

  if (spindleTempC >= 75) {
    score += 0.25;
    factors.push('OVERHEAT_RISK');
  } else if (spindleTempC >= 60) {
    score += 0.1;
    factors.push('ELEVATED_TEMP');
  }

  const riskScore = Math.min(1, Math.round(score * 1000) / 1000);
  const level = riskScore >= 0.7 ? 'HIGH' : riskScore >= 0.35 ? 'MEDIUM' : 'LOW';

  return {
    apiName: manifest?.apiName ?? 'calc_equipment_risk_score',
    equipId,
    riskScore,
    level,
    factors,
  };
}
