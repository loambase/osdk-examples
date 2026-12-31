# 工程经济止损指挥中心 (`infra-econ-warroom`)

基于 `ws_infra_project_econ` 本体与 `@loambase/osdk-react` + Bridge v2 构建的旗舰演示作战台：
- **Act 1**：离线 2.5D 工程走廊态势沙盘 + 西秦岭隧道 K18+300 断层剖面语义缩放；
- **Act 2**：2.5D 分层本体玻璃栈 + 60 天因果波纹时间轴 + 毛利瀑布图 + PDF 射线穿透溯源（`CON-SUB-2026-088.pdf`）；
- **Act 3**：决策可行域等高线地形图 + 三杠杆实时沙盘求解 + 平行宇宙卷帘/幽灵叠加 + 组合 Action Diff 预演；
- **Act 4**：倒带 33 天回 `2026-10-28` 合同风控源头拦截与人工复核对比。

## 导演模式参数
- `?director=auto`：加载后自动播放 4 幕导演镜头；
- `?act=1|2|3|4`：直达指定分幕；
- `?clean=1`：隐藏底部导演控制条，适合纯净录屏（按 `H` 随时切换显示）。

## Wave P0 + P1 Universal OSDK Hooks (v2.2)

- **Governed Hooks (`@loambase/osdk-react`)**: Prefer `useOntologyTimeSeries` (TSP), `useOntologyFunction(apiName, { async: true })` (long-running Python/TS functions + SSE push), `useReasoningBreakdown` / `useReasoningAttribution` / `useReasoningTrend` / `useReasoningGraph` / `useReasoningImpact` (Class-A zero-code reasoning), `useActionRuns`, `usePermissions` (`can(resourceType, resourceKey, perm)`), `useWorkflow`, and `useMediaAssets` over raw `window.loambase` or manual `fetch`.
- **Two-Layer Codegen**: Run `osdk generate --target bridge --agents-md --out ./src/generated` against a live workspace to emit strongly-typed `bridge-client.ts`, `.loambase/contract.json` (`v2.2`), and Layer-2 `src/generated/AGENTS.md`.
