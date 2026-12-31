import type { LoambaseFixtureSet } from '@loambase/osdk-react';

/**
 * 仅用于本地 `osdk app dev` 独立离线预览模式。
 * 托管宿主 iframe (`host`) 模式下 @loambase/osdk-react 自动强制走 Bridge v2 真实本体查询，严禁静默回退。
 */
export const SC_COLDCHAIN_FIXTURES: LoambaseFixtureSet = {
  objects: {
    ScWarehouse: [
      { wh_id: 'WH-SH-01', wh_name: '上海中心冷库', city: '上海', region: 'EAST', lat: 31.23, lng: 121.47, cold_capacity_cbm: 18500, current_stock_value_cny: 12800000, near_expiry_value_cny: 680000, refrigeration_status: 'CHILLER_2_FAULT', current_temp_c: 9.4, utilization_pct: 88.5, period_date: '20261120' },
      { wh_id: 'WH-WH-02', wh_name: '武汉华中冷库', city: '武汉', region: 'CENTRAL', lat: 30.59, lng: 114.3, cold_capacity_cbm: 14200, current_stock_value_cny: 11400000, near_expiry_value_cny: 4200000, refrigeration_status: 'NORMAL_NEAR_EXPIRY', current_temp_c: 4.1, utilization_pct: 91.2, period_date: '20261120' },
      { wh_id: 'WH-NJ-03', wh_name: '南京华东副仓', city: '南京', region: 'EAST', lat: 32.06, lng: 118.79, cold_capacity_cbm: 10800, current_stock_value_cny: 7600000, near_expiry_value_cny: 450000, refrigeration_status: 'NORMAL_STANDBY', current_temp_c: 3.8, utilization_pct: 64.0, period_date: '20261120' },
      { wh_id: 'WH-BJ-04', wh_name: '北京华北冷库', city: '北京', region: 'NORTH', lat: 39.9, lng: 116.4, cold_capacity_cbm: 15600, current_stock_value_cny: 9800000, near_expiry_value_cny: 0, refrigeration_status: 'NORMAL', current_temp_c: 4.3, utilization_pct: 72.4, period_date: '20261120' },
      { wh_id: 'WH-GZ-05', wh_name: '广州华南冷库', city: '广州', region: 'SOUTH', lat: 23.13, lng: 113.26, cold_capacity_cbm: 13400, current_stock_value_cny: 8900000, near_expiry_value_cny: 0, refrigeration_status: 'NORMAL', current_temp_c: 4.5, utilization_pct: 69.8, period_date: '20261120' },
      { wh_id: 'WH-CD-06', wh_name: '成都西南冷库', city: '成都', region: 'WEST', lat: 30.57, lng: 104.06, cold_capacity_cbm: 11200, current_stock_value_cny: 6800000, near_expiry_value_cny: 0, refrigeration_status: 'NORMAL', current_temp_c: 4.0, utilization_pct: 61.5, period_date: '20261120' },
    ],
    ScCarrier: [
      { carrier_id: 'CAR-HK-OWN-01', carrier_name: '华康自有医药冷链车队', gsp_certified: 'YES', available_trucks: 12, cost_per_km: 11.5, on_time_rate_pct: 98.4, temp_compliance_pct: 99.8 },
      { carrier_id: 'CAR-SF-MED-02', carrier_name: '顺丰医药冷运应急专班', gsp_certified: 'YES', available_trucks: 16, cost_per_km: 14.8, on_time_rate_pct: 99.1, temp_compliance_pct: 99.9 },
      { carrier_id: 'CAR-SINO-03', carrier_name: '国药控股华东冷链干线', gsp_certified: 'YES', available_trucks: 10, cost_per_km: 13.2, on_time_rate_pct: 97.6, temp_compliance_pct: 99.5 },
      { carrier_id: 'CAR-UNSAFE-04', carrier_name: '极速普运快车(无GSP验证)', gsp_certified: 'NO', available_trucks: 24, cost_per_km: 6.5, on_time_rate_pct: 89.2, temp_compliance_pct: 81.0 },
    ],
    ScColdBatch: [
      { batch_no: 'LOT-SH-0921', sku_code: 'SKU-INS-GLAR', sku_name: '甘精胰岛素注射液(300U)', wh_id: 'WH-SH-01', region: 'EAST', qty: 1600, unit_value_cny: 900, batch_value_cny: 1440000, expiry_days_left: 192, days_to_redline_90d: 102, near_expiry_value_cny: 0, max_temp_c: 9.4, min_temp_c: 4.8, gsp_breach_flag: 1, gsp_status: 'BREACH_TEMP_EXCURSION', carrier_gsp_certified: 1, period_date: '20261120' },
      { batch_no: 'LOT-SH-0924', sku_code: 'SKU-VAC-FLU4', sku_name: '四价流感病毒裂解疫苗', wh_id: 'WH-SH-01', region: 'EAST', qty: 600, unit_value_cny: 1200, batch_value_cny: 720000, expiry_days_left: 175, days_to_redline_90d: 85, near_expiry_value_cny: 0, max_temp_c: 6.2, min_temp_c: 3.9, gsp_breach_flag: 0, gsp_status: 'HOLD_UNVERIFIED_CARRIER', carrier_gsp_certified: 0, period_date: '20261120' },
      { batch_no: 'LOT-WH-0812', sku_code: 'SKU-INS-GLAR', sku_name: '甘精胰岛素注射液(300U)', wh_id: 'WH-WH-02', region: 'EAST', qty: 2800, unit_value_cny: 900, batch_value_cny: 2520000, expiry_days_left: 108, days_to_redline_90d: 18, near_expiry_value_cny: 2520000, max_temp_c: 4.2, min_temp_c: 3.1, gsp_breach_flag: 0, gsp_status: 'COMPLIANT_NEAR_EXPIRY', carrier_gsp_certified: 1, period_date: '20261120' },
      { batch_no: 'LOT-WH-0815', sku_code: 'SKU-VAC-FLU4', sku_name: '四价流感病毒裂解疫苗', wh_id: 'WH-WH-02', region: 'EAST', qty: 1400, unit_value_cny: 1200, batch_value_cny: 1680000, expiry_days_left: 106, days_to_redline_90d: 16, near_expiry_value_cny: 1680000, max_temp_c: 3.8, min_temp_c: 2.9, gsp_breach_flag: 0, gsp_status: 'COMPLIANT_NEAR_EXPIRY', carrier_gsp_certified: 1, period_date: '20261120' },
      { batch_no: 'LOT-NJ-1102', sku_code: 'SKU-INS-GLAR', sku_name: '甘精胰岛素注射液(300U)', wh_id: 'WH-NJ-03', region: 'EAST', qty: 2400, unit_value_cny: 900, batch_value_cny: 2160000, expiry_days_left: 215, days_to_redline_90d: 125, near_expiry_value_cny: 0, max_temp_c: 4.1, min_temp_c: 3.0, gsp_breach_flag: 0, gsp_status: 'COMPLIANT', carrier_gsp_certified: 1, period_date: '20261120' },
      { batch_no: 'LOT-NJ-1106', sku_code: 'SKU-VAC-FLU4', sku_name: '四价流感病毒裂解疫苗', wh_id: 'WH-NJ-03', region: 'EAST', qty: 1500, unit_value_cny: 1200, batch_value_cny: 1800000, expiry_days_left: 198, days_to_redline_90d: 108, near_expiry_value_cny: 0, max_temp_c: 3.9, min_temp_c: 2.8, gsp_breach_flag: 0, gsp_status: 'COMPLIANT', carrier_gsp_certified: 1, period_date: '20261120' },
    ],
    ScTransportRoute: [
      { route_id: 'RT-SH-HZ-11', from_wh_id: 'WH-SH-01', region: 'EAST', to_city: '杭州', to_lat: 30.27, to_lng: 120.15, carrier_id: 'CAR-HK-OWN-01', distance_km: 178, transit_hours: 4.0, delay_hours: 42.0, disruption_status: 'BLOCKED_TYPHOON', route_type: 'PRIMARY', period_date: '20261120' },
      { route_id: 'RT-SH-SZ-11', from_wh_id: 'WH-SH-01', region: 'EAST', to_city: '苏州', to_lat: 31.3, to_lng: 120.58, carrier_id: 'CAR-HK-OWN-01', distance_km: 102, transit_hours: 2.5, delay_hours: 38.0, disruption_status: 'BLOCKED_TYPHOON', route_type: 'PRIMARY', period_date: '20261120' },
      { route_id: 'RT-SH-NB-11', from_wh_id: 'WH-SH-01', region: 'EAST', to_city: '宁波', to_lat: 29.87, to_lng: 121.55, carrier_id: 'CAR-SINO-03', distance_km: 216, transit_hours: 4.5, delay_hours: 48.0, disruption_status: 'BLOCKED_TYPHOON', route_type: 'PRIMARY', period_date: '20261120' },
      { route_id: 'RT-SH-WX-11', from_wh_id: 'WH-SH-01', region: 'EAST', to_city: '无锡', to_lat: 31.49, to_lng: 120.31, carrier_id: 'CAR-HK-OWN-01', distance_km: 138, transit_hours: 3.0, delay_hours: 34.0, disruption_status: 'BLOCKED_TYPHOON', route_type: 'PRIMARY', period_date: '20261120' },
      { route_id: 'RT-WH-HZ-11', from_wh_id: 'WH-WH-02', region: 'EAST', to_city: '杭州', to_lat: 30.27, to_lng: 120.15, carrier_id: 'CAR-SF-MED-02', distance_km: 745, transit_hours: 11.5, delay_hours: 2.0, disruption_status: 'READY_REROUTE', route_type: 'REROUTE_FEFO', period_date: '20261120' },
      { route_id: 'RT-WH-SH-11', from_wh_id: 'WH-WH-02', region: 'EAST', to_city: '上海', to_lat: 31.23, to_lng: 121.47, carrier_id: 'CAR-SF-MED-02', distance_km: 825, transit_hours: 13.0, delay_hours: 2.5, disruption_status: 'READY_REROUTE', route_type: 'REROUTE_FEFO', period_date: '20261120' },
      { route_id: 'RT-NJ-SZ-11', from_wh_id: 'WH-NJ-03', region: 'EAST', to_city: '苏州', to_lat: 31.3, to_lng: 120.58, carrier_id: 'CAR-SINO-03', distance_km: 215, transit_hours: 4.2, delay_hours: 1.0, disruption_status: 'READY_REROUTE', route_type: 'REROUTE_DETOUR', period_date: '20261120' },
      { route_id: 'RT-NJ-HZ-11', from_wh_id: 'WH-NJ-03', region: 'EAST', to_city: '杭州', to_lat: 30.27, to_lng: 120.15, carrier_id: 'CAR-SINO-03', distance_km: 278, transit_hours: 5.0, delay_hours: 1.5, disruption_status: 'READY_REROUTE', route_type: 'REROUTE_DETOUR', period_date: '20261120' },
    ],
    ScHospitalDemand: [
      { demand_key: 'HOSP-SH-01@2026-11', hospital_code: 'HOSP-SH-01', hospital_name: '复旦大学附属中山医院', city: '上海', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.19, lng: 121.45, priority_level: 'P0', sku_code: 'SKU-INS-GLAR', required_qty: 1450, stock_hours_left: 14, shortage_qty: 980, penalty_risk_cny: 520000, available_fefo_qty: 2800, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-SH-02@2026-11', hospital_code: 'HOSP-SH-02', hospital_name: '上海交通大学医学院附属瑞金医院', city: '上海', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.21, lng: 121.47, priority_level: 'P0', sku_code: 'SKU-INS-GLAR', required_qty: 1380, stock_hours_left: 16, shortage_qty: 920, penalty_risk_cny: 490000, available_fefo_qty: 2800, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-HZ-03@2026-11', hospital_code: 'HOSP-HZ-03', hospital_name: '浙江大学医学院附属第一医院', city: '杭州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 30.26, lng: 120.18, priority_level: 'P0', sku_code: 'SKU-INS-GLAR', required_qty: 1260, stock_hours_left: 18, shortage_qty: 840, penalty_risk_cny: 450000, available_fefo_qty: 2800, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-HZ-04@2026-11', hospital_code: 'HOSP-HZ-04', hospital_name: '浙江大学医学院附属第二医院', city: '杭州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 30.25, lng: 120.17, priority_level: 'P0', sku_code: 'SKU-VAC-FLU4', required_qty: 1120, stock_hours_left: 21, shortage_qty: 760, penalty_risk_cny: 410000, available_fefo_qty: 1400, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-SZ-05@2026-11', hospital_code: 'HOSP-SZ-05', hospital_name: '苏州大学附属第一医院', city: '苏州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.32, lng: 120.62, priority_level: 'P0', sku_code: 'SKU-INS-GLAR', required_qty: 1040, stock_hours_left: 22, shortage_qty: 680, penalty_risk_cny: 360000, available_fefo_qty: 2800, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-NB-06@2026-11', hospital_code: 'HOSP-NB-06', hospital_name: '宁波大学附属第一医院', city: '宁波', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 29.86, lng: 121.54, priority_level: 'P0', sku_code: 'SKU-VAC-FLU4', required_qty: 960, stock_hours_left: 24, shortage_qty: 620, penalty_risk_cny: 330000, available_fefo_qty: 1400, supply_status: 'CRITICAL_SHORTAGE', period_date: '20261130' },
      { demand_key: 'HOSP-WX-07@2026-11', hospital_code: 'HOSP-WX-07', hospital_name: '无锡市人民医院', city: '无锡', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.51, lng: 120.32, priority_level: 'P1', sku_code: 'SKU-INS-GLAR', required_qty: 640, stock_hours_left: 27, shortage_qty: 320, penalty_risk_cny: 160000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-NJ-08@2026-11', hospital_code: 'HOSP-NJ-08', hospital_name: '南京鼓楼医院', city: '南京', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 32.05, lng: 118.78, priority_level: 'P1', sku_code: 'SKU-INS-GLAR', required_qty: 720, stock_hours_left: 32, shortage_qty: 240, penalty_risk_cny: 120000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-JX-09@2026-11', hospital_code: 'HOSP-JX-09', hospital_name: '嘉兴市第一医院', city: '嘉兴', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 30.75, lng: 120.75, priority_level: 'P1', sku_code: 'SKU-VAC-FLU4', required_qty: 520, stock_hours_left: 26, shortage_qty: 260, penalty_risk_cny: 130000, available_fefo_qty: 1400, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-SX-10@2026-11', hospital_code: 'HOSP-SX-10', hospital_name: '绍兴市人民医院', city: '绍兴', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 30.0, lng: 120.58, priority_level: 'P1', sku_code: 'SKU-INS-GLAR', required_qty: 480, stock_hours_left: 28, shortage_qty: 220, penalty_risk_cny: 110000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-CZ-11@2026-11', hospital_code: 'HOSP-CZ-11', hospital_name: '常州市第一人民医院', city: '常州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.78, lng: 119.97, priority_level: 'P1', sku_code: 'SKU-INS-GLAR', required_qty: 510, stock_hours_left: 30, shortage_qty: 200, penalty_risk_cny: 95000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-NT-12@2026-11', hospital_code: 'HOSP-NT-12', hospital_name: '南通大学附属医院', city: '南通', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 32.01, lng: 120.86, priority_level: 'P1', sku_code: 'SKU-VAC-FLU4', required_qty: 490, stock_hours_left: 29, shortage_qty: 210, penalty_risk_cny: 105000, available_fefo_qty: 1400, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-WZ-13@2026-11', hospital_code: 'HOSP-WZ-13', hospital_name: '温州医科大学附属第一医院', city: '温州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 27.99, lng: 120.69, priority_level: 'P1', sku_code: 'SKU-INS-GLAR', required_qty: 580, stock_hours_left: 31, shortage_qty: 250, penalty_risk_cny: 125000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-HF-14@2026-11', hospital_code: 'HOSP-HF-14', hospital_name: '中国科学技术大学附属第一医院', city: '合肥', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 31.86, lng: 117.28, priority_level: 'P2', sku_code: 'SKU-INS-GLAR', required_qty: 540, stock_hours_left: 34, shortage_qty: 160, penalty_risk_cny: 75000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-JH-15@2026-11', hospital_code: 'HOSP-JH-15', hospital_name: '金华市中心医院', city: '金华', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 29.1, lng: 119.65, priority_level: 'P2', sku_code: 'SKU-VAC-FLU4', required_qty: 420, stock_hours_left: 33, shortage_qty: 140, penalty_risk_cny: 68000, available_fefo_qty: 1400, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-TZ-16@2026-11', hospital_code: 'HOSP-TZ-16', hospital_name: '台州市中心医院', city: '台州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 28.66, lng: 121.42, priority_level: 'P2', sku_code: 'SKU-VAC-FLU4', required_qty: 410, stock_hours_left: 30, shortage_qty: 150, penalty_risk_cny: 72000, available_fefo_qty: 1400, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-YZ-17@2026-11', hospital_code: 'HOSP-YZ-17', hospital_name: '苏北人民医院', city: '扬州', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 32.39, lng: 119.41, priority_level: 'P2', sku_code: 'SKU-INS-GLAR', required_qty: 430, stock_hours_left: 35, shortage_qty: 120, penalty_risk_cny: 55000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
      { demand_key: 'HOSP-ZJ-18@2026-11', hospital_code: 'HOSP-ZJ-18', hospital_name: '镇江市第一人民医院', city: '镇江', region: 'EAST', primary_wh_id: 'WH-SH-01', lat: 32.2, lng: 119.45, priority_level: 'P2', sku_code: 'SKU-INS-GLAR', required_qty: 390, stock_hours_left: 35, shortage_qty: 110, penalty_risk_cny: 50000, available_fefo_qty: 2800, supply_status: 'AT_RISK_T36H', period_date: '20261130' },
    ],
    ScColdChainAlert: [
      { alert_id: 'ALT-SH-TYPHOON-01', alert_type: 'TYPHOON_CORRIDOR_CLOSURE', severity: 'CRITICAL', severity_weight: 45, ref_wh_id: 'WH-SH-01', region: 'EAST', ref_batch_no: '', peak_temp_c: 6.0, summary: '超强台风“海燕”逼近长三角，沪杭/沪宁/杭甬冷链干线实施交通封闭', detected_at: '2026-11-20T06:30:00Z', period_date: '20261120' },
      { alert_id: 'ALT-SH-CHILLER-02', alert_type: 'CHILLER_FAILURE', severity: 'CRITICAL', severity_weight: 35, ref_wh_id: 'WH-SH-01', region: 'EAST', ref_batch_no: 'LOT-SH-0921', peak_temp_c: 9.4, summary: '上海中心冷库 2 号压缩机故障告警，LOT-SH-0921 峰值达 9.4°C 超 GSP 红线', detected_at: '2026-11-20T07:15:00Z', period_date: '20261120' },
      { alert_id: 'ALT-WH-EXPIRY-03', alert_type: 'NEAR_EXPIRY_CLUSTER', severity: 'HIGH', severity_weight: 20, ref_wh_id: 'WH-WH-02', region: 'EAST', ref_batch_no: 'LOT-WH-0812', peak_temp_c: 4.2, summary: '武汉冷库 LOT-WH-0812/0815 共 ¥420 万合规批次距90天准入红线仅剩16-18天', detected_at: '2026-11-20T07:45:00Z', period_date: '20261120' },
    ],
    ScTransferOrder: [
      { transfer_id: 'TRF-2611-INIT-01', from_wh_id: 'WH-WH-02', region: 'EAST', to_hospital: '复旦大学附属中山医院', to_city: '上海', batch_no: 'LOT-WH-0812', qty: 600, carrier_id: 'CAR-SF-MED-02', est_cost_cny: 68000, expiry_saved_cny: 540000, qp_approval_status: 'PENDING_QP', status: 'PROPOSED', period_date: '20261120' },
      { transfer_id: 'TRF-2611-INIT-02', from_wh_id: 'WH-NJ-03', region: 'EAST', to_hospital: '浙江大学医学院附属第一医院', to_city: '杭州', batch_no: 'LOT-NJ-1102', qty: 400, carrier_id: 'CAR-SINO-03', est_cost_cny: 42000, expiry_saved_cny: 0, qp_approval_status: 'PENDING_QP', status: 'PROPOSED', period_date: '20261120' },
    ],
    ScGovernanceTicket: [
      { ticket_id: 'TKT-SC-2611-001', action_type: 'GSP_LOCK_BATCH', ref_key: 'LOT-SH-0921', region: 'EAST', assignee: '质量受权人(QP)·周明远', est_saved_cny: 1440000, summary: '强制锁定 9.4°C 超温批次 LOT-SH-0921', status: 'PROPOSED', period_date: '20261120' },
      { ticket_id: 'TKT-SC-2611-002', action_type: 'FEFO_REROUTE_DISPATCH', ref_key: 'HOSP-SH-01@2026-11', region: 'EAST', assignee: '全国冷链调度总监·林晓峰', est_saved_cny: 2600000, summary: '启动武汉 FEFO + 南京绕行应急调拨', status: 'PROPOSED', period_date: '20261120' },
    ],
  },
  decisions: {
    sc_gsp_compliance_guard: {
      status: 'DECIDED',
      primary: {
        ruleId: 'r1_temp_excursion_hard_block',
        label: 'R1·GSP 超温红线硬拦截（峰值 > 8°C，严禁跨仓调拨）',
      },
    },
    sc_shortage_expiry_scorecard: {
      status: 'DECIDED',
      grade: 'CRITICAL',
      totalScore: 100,
      gradeLabel: '极高危断供预警（立即启动武汉 FEFO + 南京绕行应急冷链调拨）',
    },
  },
};
