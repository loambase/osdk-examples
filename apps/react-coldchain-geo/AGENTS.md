# sc-coldchain-geo-warroom · 医药冷链全国 3D 仓网应急沙盘

## 架构护栏
- 基于 `@loambase/osdk-react` 真实宿主 Bridge v2 读取 `ws_sc_coldchain` 实时托管本体数据，严禁在托管态静默回退 Mock。
- 严格离线沙箱兼容（`connect-src 'none'`）：内置精简中国省级 GeoJSON 与纯 Canvas 3D 透视投影引擎，零外网地图瓦片与 CDN 依赖。
- 完整 4 幕应急指挥闭环：
  1. **Act 01 · 全国 3D 冷链仓网态势**：6 大区域冷库 3D 货值/效期柱体 + 3D 发光弧线航路 + 超强台风红色锋面 + 2.5D 12h/24h/48h 冷链履约等时圈。
  2. **Act 02 · 2.5D 效期沙漏 × GSP 合规卫士**：`LOT-SH-0921`（9.4°C > 8°C）由 DMN `sc_gsp_compliance_guard` 一票否决拦截 vs 武汉仓 ¥420 万合规近效期批次 FEFO 优先消化。
  3. **Act 03 · 多杠杆 3D 航线重组推演**：Plan A（硬等上海解封，4 院断供损 ¥248 万）vs Plan B（武汉 FEFO + 南京副仓绕行 + GSP 认证冷链车队，零断供、消化 ¥260 万临期、运费 ¥34 万 < ¥50 万红线、DMN 护栏全绿）。
  4. **Act 04 · 受控执行 & L1 调拨变单导出**：`stageActionPlan` 一键打包锁批令 + 跨仓调拨令进入 QP 审批流，并支持 `exportChangeOrder(format="xlsx")` 导出 WMS/TMS 指令单。

## Wave P0 + P1 Universal OSDK Hooks (v2.2)

- **Governed Hooks (`@loambase/osdk-react`)**: Prefer `useOntologyTimeSeries` (TSP), `useOntologyFunction(apiName, { async: true })` (long-running Python/TS functions + SSE push), `useReasoningBreakdown` / `useReasoningAttribution` / `useReasoningTrend` / `useReasoningGraph` / `useReasoningImpact` (Class-A zero-code reasoning), `useActionRuns`, `usePermissions` (`can(resourceType, resourceKey, perm)`), `useWorkflow`, and `useMediaAssets` over raw `window.loambase` or manual `fetch`.
- **Two-Layer Codegen**: Run `osdk generate --target bridge --agents-md --out ./src/generated` against a live workspace to emit strongly-typed `bridge-client.ts`, `.loambase/contract.json` (`v2.2`), and Layer-2 `src/generated/AGENTS.md`.
