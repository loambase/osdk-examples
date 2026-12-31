import type { LoambaseFixtureSet } from '@loambase/osdk-vue';

export interface EquipmentRow extends Record<string, unknown> {
  equip_id: string;
  equip_name: string;
  status: 'RUNNING' | 'IDLE' | 'FAULT';
  oee_pct: number;
  unit_cost_cny: string;
  owner_phone: string;
}

export const VUE_STARTER_FIXTURES: LoambaseFixtureSet = {
  context: {
    appName: 'loambase-vue-starter',
    workspaceId: 'ws_tck_standard',
    theme: 'light',
    locale: 'zh-CN',
  },
  objects: {
    tck_equipment: [
      {
        equip_id: 'EQ-001',
        equip_name: '五轴龙门加工中心 A1',
        status: 'RUNNING',
        oee_pct: 88.5,
        unit_cost_cny: '1250000.75',
        owner_phone: '***',
      },
      {
        equip_id: 'EQ-002',
        equip_name: '激光焊接工作站 B2',
        status: 'FAULT',
        oee_pct: 61.2,
        unit_cost_cny: '860000.25',
        owner_phone: '***',
      },
    ],
  },
  metrics: {
    'tck_equipment.avg_oee_pct': {
      value: 74.85,
      rows: [{ avg_oee_pct: 74.85 }],
      maskedProperties: {},
    },
  },
};
