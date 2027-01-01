import type { LoambaseFixtureSet } from '@loambase/osdk-react';
import type { TckEquipment, TckWorkOrder } from './generated/index.js';

const EQUIPMENT_FIXTURES: TckEquipment[] = [
  {
    equip_id: 'EQ-001',
    equip_name: '五轴龙门加工中心 A1',
    status: 'RUNNING',
    health_grade: 'A',
    notes_rich: '<p>主轴高精度校准完成</p>',
    line_no: 1,
    cycle_count: 900719925474001,
    oee_pct: 88.5,
    defect_rate_ppm: 120.5,
    cycle_time_sec: 42.5,
    spindle_length_mm: 1250.0,
    machine_mass_kg: 8450.5,
    install_lat: 30.5928,
    install_lon: 114.3055,
    spindle_torque_nm: 385.2,
    unit_cost_cny: '1250000.75',
    import_price_usd: '173611.21',
    is_critical: true,
    commissioned_date: '2024-03-15',
    last_heartbeat_at: '2026-12-30T08:30:00Z',
    tags: ['bottleneck', 'cnc-5axis'],
    spec_payload: { powerKw: 42.5, vendor: 'Shenyang-CNC' },
    location_point: { type: 'Point', coordinates: [114.3055, 30.5928] },
    safety_zone: {
      type: 'Polygon',
      coordinates: [[[114.3, 30.59], [114.31, 30.59], [114.31, 30.6], [114.3, 30.6], [114.3, 30.59]]],
    },
    manual_doc: 'media_doc_001',
    inspection_photos: ['media_img_001', 'media_img_002'],
    owner_phone: '***',
    owner_email: '***',
    operator_id_card: '***',
    twin_portal_url: 'https://twin.example.com/equip/EQ-001',
  },
  {
    equip_id: 'EQ-002',
    equip_name: '激光焊接工作站 B2',
    status: 'FAULT',
    health_grade: 'C',
    notes_rich: '<p>待换保护镜片</p>',
    line_no: 2,
    cycle_count: 412005,
    oee_pct: 61.2,
    defect_rate_ppm: 980.0,
    cycle_time_sec: 68.0,
    spindle_length_mm: 820.0,
    machine_mass_kg: 4120.0,
    install_lat: 30.5988,
    install_lon: 114.3155,
    spindle_torque_nm: 195.0,
    unit_cost_cny: '860000.25',
    import_price_usd: '119444.48',
    is_critical: false,
    commissioned_date: '2025-01-10',
    last_heartbeat_at: '2026-12-30T08:25:00Z',
    tags: ['laser', 'weld'],
    spec_payload: { powerKw: 18.0, vendor: 'HanLaser' },
    location_point: { type: 'Point', coordinates: [114.3155, 30.5988] },
    manual_doc: 'media_doc_002',
    inspection_photos: [],
    owner_phone: '***',
    owner_email: '***',
    operator_id_card: '***',
    twin_portal_url: 'https://twin.example.com/equip/EQ-002',
  },
];

const WORK_ORDER_FIXTURES: TckWorkOrder[] = [
  {
    wo_id: 'WO-1001',
    equip_id: 'EQ-001',
    severity: 'HIGH',
    estimated_cost: '4800.50',
    planned_duration_min: 90.0,
    assignee_email: '***',
  },
];

export const REACT_STARTER_FIXTURES: LoambaseFixtureSet = {
  context: {
    appName: 'loambase-react-starter',
    workspaceId: 'ws_tck_standard',
    theme: 'light',
    locale: 'zh-CN',
  },
  permissions: {
    workspaceId: 'ws_tck_standard',
    globalRoles: ['WS_ADMIN'],
    permissions: {
      OBJECT: { tck_equipment: ['READ', 'WRITE'], tck_work_order: ['READ'] },
      ACTION: {
        'tck_equipment.dispatch_maintenance': ['EXECUTE'],
        'tck_equipment.batch_mark_status': ['EXECUTE'],
      },
    },
  },
  objects: {
    tck_equipment: EQUIPMENT_FIXTURES,
    tck_work_order: WORK_ORDER_FIXTURES,
  },
  metrics: {
    'tck_equipment.avg_oee_pct': {
      value: 74.85,
      rows: [{ avg_oee_pct: 74.85 }],
      maskedProperties: {},
    },
  },
  timeSeries: {
    'tck_equipment.spindle_temp_ts': {
      objectName: 'tck_equipment',
      propertyApiName: 'spindle_temp_ts',
      totalPoints: 3,
      truncated: false,
      series: [
        {
          seriesKey: 'EQ-001',
          points: [
            { timestamp: '2026-12-30T08:00:00Z', value: 48.2 },
            { timestamp: '2026-12-30T08:15:00Z', value: 51.6 },
            { timestamp: '2026-12-30T08:30:00Z', value: 53.1 },
          ],
        },
      ],
    },
  },
  functions: {
    calc_equipment_risk_score: () => ({
      riskScore: 0.87,
      level: 'HIGH',
    }),
  },
};
