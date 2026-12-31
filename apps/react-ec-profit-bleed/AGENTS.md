# 虚假爆款失血解剖室 (`ec-profit-bleed-warroom`)

基于 `mkt-ecommerce-core-v1`（工作空间 `ws_ec_profit_warroom`）与 `@loambase/osdk-react` + Bridge v2 构建的电商利润止血作战沙盘：
- **Act 1 · 态势感知**：动态粒子失血桑基河流（GMV → 偏码退货 / 仅退款黑洞 / 千川投流 / 达人坑位费 → 倒灌净利）+ SKU 引力四象限雷达（锁定伪爆款 `SKU-COAT-901`）；
- **Act 2 · 多跳归因与 ACH 证伪**：4 层本体因果穿透图 + 3 大 OMG FEEL 决策模型实时裁决 + ACH 竞争假设证伪面板；
- **Act 3 · 多杠杆止血推演与 DMN 护栏**：3 根实体止血推子（批次隔离 / 千川精准控投 / 达人转纯佣）+ Before/After 双宇宙净利瀑布 + `mkt_ec_closed_loop` 实时因果仿真 + 流量断崖红线守卫；
- **Act 4 · 受控执行与回流验真**：`stageActionPlan` 一键弹出三合一防爆确认框生成 3 张 `MktEcActionTicket` + T+7d/T+30d 真实回流曲线。

## 导演控制器参数 (`window.__EC_DIRECTOR__`)
- `?director=auto`：加载后自动播放 4 幕导演镜头；
- `?act=1|2|3|4`：直达指定分幕；
- `?clean=1`：隐藏底部导演控制条，用于纯净 1080p 录屏（按 `H` 键切换显示）。

## Wave P0 + P1 Universal OSDK Hooks (v2.2)

- **Governed Hooks (`@loambase/osdk-react`)**: Prefer `useOntologyTimeSeries` (TSP), `useOntologyFunction(apiName, { async: true })` (long-running Python/TS functions + SSE push), `useReasoningBreakdown` / `useReasoningAttribution` / `useReasoningTrend` / `useReasoningGraph` / `useReasoningImpact` (Class-A zero-code reasoning), `useActionRuns`, `usePermissions` (`can(resourceType, resourceKey, perm)`), `useWorkflow`, and `useMediaAssets` over raw `window.loambase` or manual `fetch`.
- **Two-Layer Codegen**: Run `osdk generate --target bridge --agents-md --out ./src/generated` against a live workspace to emit strongly-typed `bridge-client.ts`, `.loambase/contract.json` (`v2.2`), and Layer-2 `src/generated/AGENTS.md`.
