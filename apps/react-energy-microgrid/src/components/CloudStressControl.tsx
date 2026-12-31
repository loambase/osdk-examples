import {
  REDLINE_KW,
  SOC_MIN_LIMIT,
  fmtNum,
  type EnergyBessUnitRow,
  type EnergyLoadClusterRow,
  type EnergyPvArrayRow,
  type HourlySimPoint,
  type MicrogridSimResult,
} from '../types';

interface CloudStressControlProps {
  point: HourlySimPoint;
  sim: MicrogridSimResult;
  cloudDrop: boolean;
  selectedHour: number;
  selectedId: string | null;
  pvUnits: EnergyPvArrayRow[];
  bessUnits: EnergyBessUnitRow[];
  loadUnits: EnergyLoadClusterRow[];
  onToggleCloudDrop: () => void;
  onChangeHour: (hour: number) => void;
  onSelectEquipment: (id: string) => void;
  onNextAct: () => void;
}

export function CloudStressControl({
  point,
  sim,
  cloudDrop,
  selectedHour,
  selectedId,
  pvUnits,
  bessUnits,
  loadUnits,
  onToggleCloudDrop,
  onChangeHour,
  onSelectEquipment,
  onNextAct,
}: CloudStressControlProps) {
  const overloadKw = Math.max(0, point.netTransformerKw - REDLINE_KW);
  const bess2 = bessUnits.find((b) => b.bess_code === 'BESS-02');
  const pvClearSum = pvUnits.reduce((s, p) => s + (Number(p.clear_sky_output_kw) || 0), 0) || 1900;

  return (
    <aside className="side-panel">
      <div className="panel-card">
        <div className="panel-head">
          <span className="panel-kicker">ACT 01 · RED-TEAM STRESS TEST</span>
          <h3>强对流云团红队压测控制台</h3>
        </div>

        <button
          type="button"
          className={`cloud-stress-btn ${cloudDrop ? 'is-storm' : ''}`}
          onClick={onToggleCloudDrop}
        >
          <span className="cs-icon">{cloudDrop ? '⛈' : '☀'}</span>
          <span className="cs-body">
            <strong>
              {cloudDrop ? '压测激活：14:00 云团致光伏骤降 -65%' : '注入 14:00 强对流云团骤降压测 (-65% PV)'}
            </strong>
            <small>
              {cloudDrop
                ? '天空压暗 · 光伏锐减至 665 kW · 主变飙红冲破 4,500 kW'
                : '当前晴天基线：点击一键切换午后极端云团冲击工况'}
            </small>
          </span>
          <span className={`cs-pill ${cloudDrop ? 'pill-red' : 'pill-cyan'}`}>
            {cloudDrop ? 'STORM ON' : 'CLEAR SKY'}
          </span>
        </button>

        <div className="hour-scrubber">
          <div className="scrubber-head">
            <span>观测时刻切片</span>
            <strong className="mono-bright">
              {point.label} · {point.tierLabel} ({point.price.toFixed(2)} 元/kWh)
            </strong>
          </div>
          <input
            type="range"
            min={0}
            max={23}
            value={selectedHour}
            onChange={(e) => onChangeHour(Number(e.target.value))}
          />
          <div className="scrubber-ticks">
            <button type="button" onClick={() => onChangeHour(3)}>03:00 谷段</button>
            <button type="button" onClick={() => onChangeHour(12)}>12:00 平段</button>
            <button type="button" className={selectedHour === 14 ? 'is-active' : ''} onClick={() => onChangeHour(14)}>
              14:00 尖峰压测
            </button>
            <button type="button" onClick={() => onChangeHour(20)}>20:00 晚峰</button>
          </div>
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-head">
          <span className="panel-kicker">POWER BALANCE TELEMETRY · {point.label}</span>
          <h3>实时母线功率平衡与红线诊断</h3>
        </div>

        <div className="telemetry-grid">
          <div className="tel-item">
            <span>园区总负荷</span>
            <strong>{fmtNum(point.grossLoadKw)} kW</strong>
          </div>
          <div className="tel-item">
            <span>屋顶光伏对冲</span>
            <strong className={cloudDrop ? 'val-amber' : 'val-gold'}>
              -{fmtNum(point.pvActualKw)} kW
            </strong>
            <small>晴天满发 {fmtNum(pvClearSum)} kW</small>
          </div>
          <div className="tel-item">
            <span>储能舱削峰</span>
            <strong className={point.bessPowerKw >= 0 ? 'val-emerald' : 'val-cyan'}>
              {point.bessPowerKw >= 0 ? `-${fmtNum(point.bessPowerKw)}` : `+${fmtNum(-point.bessPowerKw)}`} kW
            </strong>
            <small>BESS-02 谷充仅 {bess2?.valley_target_soc_pct ?? 58}%</small>
          </div>
          <div className={`tel-item ${overloadKw > 0 ? 'is-danger' : 'is-safe'}`}>
            <span>主变 15m 需量</span>
            <strong className={overloadKw > 0 ? 'val-crimson' : 'val-emerald'}>
              {fmtNum(point.netTransformerKw)} kW
            </strong>
            <small>
              {overloadKw > 0
                ? `超 4,500 红线 +${fmtNum(overloadKw)} kW!`
                : `安全裕度 ${fmtNum(REDLINE_KW - point.netTransformerKw)} kW`}
            </small>
          </div>
        </div>

        <div className="equip-strip">
          <div className="equip-strip-title">本体设备快检（点击高亮 2.5D 能源积木）</div>
          <div className="equip-chips">
            {[
              { id: 'TR-MAIN-01', label: '1号主变', val: `${fmtNum(point.netTransformerKw)} kW`, danger: overloadKw > 0 },
              { id: 'BESS-02', label: 'BESS-02', val: `SoC ${point.bess2SocPct}%`, danger: point.bess2SocPct < 24 },
              { id: 'PV-ROOF-A', label: '光伏阵列', val: `${fmtNum(point.pvActualKw)} kW`, danger: cloudDrop },
              { id: 'LOAD-EV-01', label: 'EV超充站', val: `${fmtNum(point.evKw)} kW`, danger: point.evKw >= 950 },
              { id: 'LOAD-PRESS-03', label: '3号冲压线', val: `${fmtNum(point.pressKw)} kW`, danger: point.pressKw >= 1500 },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`equip-chip ${selectedId === item.id ? 'is-selected' : ''} ${item.danger ? 'is-danger' : ''}`}
                onClick={() => onSelectEquipment(item.id)}
              >
                <span>{item.label}</span>
                <b>{item.val}</b>
              </button>
            ))}
          </div>
        </div>

        <div className="panel-footer-alert">
          <div>
            <strong>上月电费异常暴增 +¥4.80 万</strong>
            <p>
              当前全天预测峰值 <b>{fmtNum(sim.peakDemandKw)} kW</b>，储能最低液位{' '}
              <b>{sim.minBessSocPct.toFixed(1)}%</b>（红线 {SOC_MIN_LIMIT}%），
              {loadUnits.length} 组负荷集群已接入实时本体监控。
            </p>
          </div>
          <button type="button" className="primary-cta" onClick={onNextAct}>
            进入本体多跳归因 →
          </button>
        </div>
      </div>
    </aside>
  );
}
