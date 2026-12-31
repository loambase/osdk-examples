import type { LoambaseFixtureSet } from '@loambase/osdk-react';

/**
 * 离线独立开发预览数据（严格遵循 createAutoTransport 约束：
 * 在 LoamBase 托管宿主 iframe 中完全禁用，强制走 window.loambase 真实受控数据）。
 */
export const EC_WARROOM_FIXTURES: LoambaseFixtureSet = {
  objects: {
    MktEcSku: [
      { sku_id: 'SKU-COAT-901', sku_name: '星澜极寒鹅绒大衣 901', category: '冬季外套', unit_cost: 420, shipping_ins_cost: 35 },
      { sku_id: 'SKU-A01', sku_name: '鹅绒轻暖冲锋衣 Pro', category: '冬季外套', unit_cost: 380, shipping_ins_cost: 32 },
      { sku_id: 'SKU-COAT-01', sku_name: '极寒鹅绒长款羽绒服', category: '冬季外套', unit_cost: 460, shipping_ins_cost: 36 },
      { sku_id: 'SKU-B02', sku_name: '美利奴羊毛打底衫', category: '针织内搭', unit_cost: 110, shipping_ins_cost: 13 },
      { sku_id: 'SKU-C03', sku_name: '抓绒防风软壳裤', category: '户外裤装', unit_cost: 165, shipping_ins_cost: 17 },
    ],
    MktEcProductionBatch: [
      { batch_id: 'BATCH-202611-A', factory_name: '苏南精工服饰一厂', batch_date: '20261012', defect_batch_qty: 18, qc_note: '10月首发批次版型标准·抽检全合格' },
      { batch_id: 'BATCH-202611-B', factory_name: '鸿达制衣代工二厂', batch_date: '20261106', defect_batch_qty: 2480, qc_note: '双11赶工胸围偏小3.5cm+袖窿偏紧（退货54.3%主因批次）' },
      { batch_id: 'FAC01-2611A', factory_name: '苏南精工服饰一厂', batch_date: '20261105', defect_batch_qty: 30, qc_note: '大货尺码抽检合格' },
      { batch_id: 'FAC02-2611B', factory_name: '鸿达制衣代工二厂', batch_date: '20261105', defect_batch_qty: 1850, qc_note: '赶工未复核胸围版型偏差-3cm（高退货主因批次）' },
    ],
    MktEcKolCampaign: [
      { campaign_id: 'KOL-LIVE-1008', kol_name: '星澜大促专场-薇薇安严选', period_date: '20261031', slot_fee: 12000, commission_rate: 0.15, gross_gmv: 160000, refund_amount: 19200, ad_spend: 11000, net_profit: 36800, loss_amount: 0, true_roi: 3.24 },
      { campaign_id: 'KOL-LIVE-1108', kol_name: '星澜大促专场-薇薇安严选', period_date: '20261130', slot_fee: 46000, commission_rate: 0.2, gross_gmv: 310000, refund_amount: 189000, ad_spend: 52000, net_profit: -68000, loss_amount: 68000, true_roi: 0.42 },
      { campaign_id: 'CAMP-1101', kol_name: '头部主播-林总严选', period_date: '20261130', slot_fee: 45000, commission_rate: 0.2, gross_gmv: 180000, refund_amount: 72000, ad_spend: 28000, net_profit: -22600, loss_amount: 22600, true_roi: 1.14 },
      { campaign_id: 'CAMP-1102', kol_name: '垂类达人-小鹿测评', period_date: '20261130', slot_fee: 8000, commission_rate: 0.15, gross_gmv: 95000, refund_amount: 9500, ad_spend: 6000, net_profit: 30175, loss_amount: 0, true_roi: 3.19 },
      { campaign_id: 'CAMP-1103', kol_name: '腰部主播-阿强好物', period_date: '20261130', slot_fee: 15000, commission_rate: 0.2, gross_gmv: 68000, refund_amount: 28000, ad_spend: 12000, net_profit: -8500, loss_amount: 8500, true_roi: 1.14 },
      { campaign_id: 'CAMP-1104', kol_name: '品牌自播一号间', period_date: '20261130', slot_fee: 0, commission_rate: 0.05, gross_gmv: 110000, refund_amount: 12000, ad_spend: 18000, net_profit: 43100, loss_amount: 0, true_roi: 4.28 },
    ],
    MktEcAdSpend: [
      { ad_id: 'AD-901-11', sku_id: 'SKU-COAT-901', campaign_id: 'KOL-LIVE-1108', ad_date: '20261115', ad_spend: 94000 },
      { ad_id: 'AD-1101', sku_id: 'SKU-A01', campaign_id: 'CAMP-1101', ad_date: '20261115', ad_spend: 42000 },
      { ad_id: 'AD-1102', sku_id: 'SKU-COAT-01', campaign_id: 'CAMP-1103', ad_date: '20261115', ad_spend: 26000 },
      { ad_id: 'AD-1103', sku_id: 'SKU-B02', campaign_id: 'CAMP-1102', ad_date: '20261115', ad_spend: 6000 },
      { ad_id: 'AD-1104', sku_id: 'SKU-C03', campaign_id: 'CAMP-1104', ad_date: '20261115', ad_spend: 18000 },
    ],
    MktEcRefund: [
      { refund_id: 'RF-901-11', order_id: 'ORD-901-11', sku_id: 'SKU-COAT-901', campaign_id: 'KOL-LIVE-1108', batch_id: 'BATCH-202611-B', carrier_name: '极速快递华东线', refund_date: '20261115', refund_amount: 264000, refund_only_amount: 38000, return_type: '仅退款', return_reason: '胸围偏小3.5cm+外箱压损仅退款' },
      { refund_id: 'RF-1101', order_id: 'ORD-1101', sku_id: 'SKU-A01', campaign_id: 'CAMP-1101', batch_id: 'FAC02-2611B', carrier_name: '极速快递华东线', refund_date: '20261115', refund_amount: 108000, refund_only_amount: 18000, return_type: '退货退款', return_reason: '尺码严重偏小+与直播描述不符' },
      { refund_id: 'RF-1102', order_id: 'ORD-1102', sku_id: 'SKU-COAT-01', campaign_id: 'CAMP-1103', batch_id: 'FAC02-2611B', carrier_name: '极速快递华东线', refund_date: '20261115', refund_amount: 84000, refund_only_amount: 24000, return_type: '仅退款', return_reason: '尺码偏小+外箱压损破损' },
    ],
    MktEcProfitPeriod: [
      { profit_key: 'SKU-COAT-901-20261031', sku_id: 'SKU-COAT-901', sku_name: '星澜极寒鹅绒大衣 901', period_date: '20261031', gross_gmv: 240000, refund_amount: 28800, ad_spend: 19200, net_profit: 35520, net_loss_amount: 0, return_rate_pct: 12.0, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-A01-20261031', sku_id: 'SKU-A01', sku_name: '鹅绒轻暖冲锋衣 Pro', period_date: '20261031', gross_gmv: 95000, refund_amount: 12000, ad_spend: 8000, net_profit: 26500, net_loss_amount: 0, return_rate_pct: 12.6, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-COAT-01-20261031', sku_id: 'SKU-COAT-01', sku_name: '极寒鹅绒长款羽绒服', period_date: '20261031', gross_gmv: 60000, refund_amount: 8000, ad_spend: 4000, net_profit: 18200, net_loss_amount: 0, return_rate_pct: 13.3, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-COAT-901-20261130', sku_id: 'SKU-COAT-901', sku_name: '星澜极寒鹅绒大衣 901', period_date: '20261130', gross_gmv: 486000, refund_amount: 264000, ad_spend: 94000, net_profit: -142000, net_loss_amount: 142000, return_rate_pct: 54.3, is_fake_bestseller: '虚假爆款' },
      { profit_key: 'SKU-A01-20261130', sku_id: 'SKU-A01', sku_name: '鹅绒轻暖冲锋衣 Pro', period_date: '20261130', gross_gmv: 180000, refund_amount: 108000, ad_spend: 42000, net_profit: -24800, net_loss_amount: 24800, return_rate_pct: 60.0, is_fake_bestseller: '虚假爆款' },
      { profit_key: 'SKU-COAT-01-20261130', sku_id: 'SKU-COAT-01', sku_name: '极寒鹅绒长款羽绒服', period_date: '20261130', gross_gmv: 120000, refund_amount: 84000, ad_spend: 26000, net_profit: -16400, net_loss_amount: 16400, return_rate_pct: 70.0, is_fake_bestseller: '虚假爆款' },
      { profit_key: 'SKU-B02-20261130', sku_id: 'SKU-B02', sku_name: '美利奴羊毛打底衫', period_date: '20261130', gross_gmv: 95000, refund_amount: 9500, ad_spend: 6000, net_profit: 34200, net_loss_amount: 0, return_rate_pct: 10.0, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-C03-20261130', sku_id: 'SKU-C03', sku_name: '抓绒防风软壳裤', period_date: '20261130', gross_gmv: 110000, refund_amount: 12000, ad_spend: 18000, net_profit: 41800, net_loss_amount: 0, return_rate_pct: 10.9, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-A01-20270115', sku_id: 'SKU-A01', sku_name: '鹅绒轻暖冲锋衣 Pro', period_date: '20270115', gross_gmv: 158000, refund_amount: 42000, ad_spend: 24500, net_profit: -9200, net_loss_amount: 9200, return_rate_pct: 26.6, is_fake_bestseller: '止损改善中' },
      { profit_key: 'SKU-COAT-01-20270115', sku_id: 'SKU-COAT-01', sku_name: '极寒鹅绒长款羽绒服', period_date: '20270115', gross_gmv: 96000, refund_amount: 31500, ad_spend: 16000, net_profit: 12400, net_loss_amount: 0, return_rate_pct: 32.8, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-B02-20270115', sku_id: 'SKU-B02', sku_name: '美利奴羊毛打底衫', period_date: '20270115', gross_gmv: 114000, refund_amount: 11000, ad_spend: 7000, net_profit: 42800, net_loss_amount: 0, return_rate_pct: 9.6, is_fake_bestseller: '健康盈利' },
      { profit_key: 'SKU-C03-20270115', sku_id: 'SKU-C03', sku_name: '抓绒防风软壳裤', period_date: '20270115', gross_gmv: 120000, refund_amount: 13000, ad_spend: 16500, net_profit: 49200, net_loss_amount: 0, return_rate_pct: 10.8, is_fake_bestseller: '健康盈利' },
    ],
    MktEcReturnPeriod: [
      { return_key: 'RET-901-A-20261031', sku_id: 'SKU-COAT-901', sku_name: '星澜极寒鹅绒大衣 901', kol_name: '星澜大促专场-薇薇安严选', batch_id: 'BATCH-202611-A', factory_name: '苏南精工服饰一厂', period_date: '20261031', shipped_orders: 200, returned_orders: 24, return_amount: 28800, refund_only_amount: 0, return_rate_pct: 12.0, top_reason: '七天无理由' },
      { return_key: 'RET-901-B-20261130', sku_id: 'SKU-COAT-901', sku_name: '星澜极寒鹅绒大衣 901', kol_name: '星澜大促专场-薇薇安严选', batch_id: 'BATCH-202611-B', factory_name: '鸿达制衣代工二厂', period_date: '20261130', shipped_orders: 405, returned_orders: 247, return_amount: 264000, refund_only_amount: 38000, return_rate_pct: 61.0, top_reason: '胸围偏小3.5cm+外箱压损仅退款' },
      { return_key: 'RET-FAC02-COAT-20261130', sku_id: 'SKU-COAT-01', sku_name: '极寒鹅绒长款羽绒服', kol_name: '薇薇安严选直播间', batch_id: 'FAC02-2611B', factory_name: '鸿达制衣代工二厂', period_date: '20261130', shipped_orders: 100, returned_orders: 70, return_amount: 84000, refund_only_amount: 24000, return_rate_pct: 70.0, top_reason: '尺码偏小+外箱压损仅退款' },
      { return_key: 'RET-FAC02-A01-20261130', sku_id: 'SKU-A01', sku_name: '鹅绒轻暖冲锋衣 Pro', kol_name: '头部主播-林总严选', batch_id: 'FAC02-2611B', factory_name: '鸿达制衣代工二厂', period_date: '20261130', shipped_orders: 150, returned_orders: 90, return_amount: 108000, refund_only_amount: 18000, return_rate_pct: 60.0, top_reason: '与直播显瘦描述不符' },
      { return_key: 'RET-FAC01-B02-20261130', sku_id: 'SKU-B02', sku_name: '美利奴羊毛打底衫', kol_name: '垂类达人-小鹿测评', batch_id: 'FAC01-2611A', factory_name: '苏南精工服饰一厂', period_date: '20261130', shipped_orders: 120, returned_orders: 12, return_amount: 9500, refund_only_amount: 0, return_rate_pct: 10.0, top_reason: '七天无理由' },
    ],
    MktEcActionTicket: [
      { ticket_id: 'TKT-EC-BASE-01', scenario_code: 'NET_PROFIT', ref_key: 'SKU-COAT-01-20261130', sku_id: 'SKU-COAT-01', period_date: '20261130', root_cause_label: '虚假爆款黑洞·千川超投', action_type: 'PAUSE_AD_AND_PRICE_FIX', priority: 'P1', assignee: '投放与商品总监', status: 'VERIFIED', target_saved_amount: 16400, actual_saved_amount: 16400, remark: '已停投低ROI计划并恢复毛利，挽回 ¥1.64 万' },
      { ticket_id: 'TKT-EC-OPEN-02', scenario_code: 'KOL_ROI', ref_key: 'CAMP-1103', sku_id: 'CAMP-1103', period_date: '20261130', root_cause_label: '腰部主播坑位费亏损', action_type: 'SWITCH_PURE_COMMISSION', priority: 'P1', assignee: '媒介采买负责人', status: 'OPEN', target_saved_amount: 8500, actual_saved_amount: 0, remark: '已发出转纯佣签约函，待核验结单' },
    ],
  },
  decisions: {
    mkt_ec_net_profit_diagnosis: {
      modelApiName: 'mkt_ec_net_profit_diagnosis',
      status: 'DECIDED',
      grade: 'CRITICAL',
      primary: {
        ruleId: 'r_ec_fake_bestseller',
        label: '虚假爆款黑洞 · 偏码高退货 + 千川超投双杀净利',
      },
    },
    mkt_ec_return_root_diagnosis: {
      modelApiName: 'mkt_ec_return_root_diagnosis',
      status: 'DECIDED',
      grade: 'CRITICAL',
      primary: {
        ruleId: 'r_ret_batch_and_kol',
        label: '偏码代工批次 + 夸大话术达人叠加引爆高退货',
      },
    },
    mkt_ec_kol_roi_scorecard: {
      modelApiName: 'mkt_ec_kol_roi_scorecard',
      status: 'DECIDED',
      grade: 'CRITICAL',
      totalScore: 100,
      gradeLabel: 'P0 拉黑止损（立即取消固定坑位费，仅签纯佣）',
    },
  },
};
