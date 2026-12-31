# Loambase OSDK Examples / Loambase OSDK 多语言官方示例仓

> Official MIT-licensed examples for building Custom Apps, Hosted Functions, Enterprise Integrations, and AI Agent workflows on **Loambase Foundry OSDK** (`v0.2.0`).
>
> Loambase Foundry OSDK 多语言官方开源示例仓（MIT 协议），覆盖 React / Vue 3 自定义应用、TypeScript / Python 托管函数、Java (JDK 8+ / Spring Boot 3) 与 Go (1.22+) 企业集成及 MCP 配置。

## 1. Interactive Custom Apps (React & Vue 3) / 交互式自定义应用

| Directory | Stack | Demo Command | Description |
| :--- | :--- | :--- | :--- |
| `apps/react-coldchain-geo` | React 19 + `@loambase/osdk-react` | `pnpm dev:demo` (`--demo coldchain`) | 医药冷链全国 3D 仓网应急沙盘 (Cold-Chain Geo Warroom) |
| `apps/react-infra-econ` | React 19 + `@loambase/osdk-react` | `pnpm dev:demo` (`--demo infra`) | 工程经济止损指挥中心 (Infrastructure Project Economics Warroom) |
| `apps/react-fin-contagion-galaxy` | React 19 + `@loambase/osdk-react` | `pnpm dev:demo` (`--demo finance`) | 产业金融担保链星系穿透沙盘 (Financial Risk Contagion Galaxy) |
| `apps/react-energy-microgrid` | React 19 + `@loambase/osdk-react` | `pnpm dev:demo` (`--demo energy`) | 新能源光储充微电网 2.5D 能源积木沙盘 (Energy Microgrid Warroom) |
| `apps/react-ec-profit-bleed` | React 19 + `@loambase/osdk-react` | `pnpm dev:demo` (`--demo ecommerce`) | 电商虚假爆款失血解剖室 (E-Commerce Profit Bleed Warroom) |
| `apps/vue-starter` | Vue 3 + `@loambase/osdk-vue` | `pnpm dev` | Vue 3 Composition API starter with CLS masking safety |

## 2. Multi-Language SDK Quickstarts / 多语言 SDK 快速入门

| Directory | Language & Package | Capabilities Demonstrated |
| :--- | :--- | :--- |
| `sdk-scripts/ts-node-quickstart` | TypeScript (`@loambase/osdk-runtime`) | Filter AST, Derived Metrics, Action validate/dryRun/execute, CLS masking |
| `sdk-scripts/python-polars-quickstart` | Python (`loambase-osdk[polars]`) | `query_object`, `export_slice` + `slice_to_polars`, Time-Series, Geo, ValueTypes |
| `sdk-scripts/java-spring-boot-quickstart` | Java (`com.loambase.osdk`) | Spring Boot 3 auto-config + pure JDK 8 `PlainJavaClientExample` + JUnit 5 IT |
| `sdk-scripts/go-quickstart` | Go 1.22+ (`github.com/loambase/loambase-osdk-go`) | Zero-dep `ObjectSet[T]`, Aggregate, Derived Metrics, Action 2PC, CLS & 403 guards |

## 3. Hosted Ontology Functions / 托管本体函数

- `functions/ts-risk-scoring`: TypeScript/ESM deterministic equipment risk scoring function + `node --test`.
- `functions/python-polars-anomaly`: Python Polars OEE anomaly detector returning `BusinessDiffBuilder` + `pytest`.

## 4. AI Agent MCP Integrations / AI Agent MCP 配置

- `agent-integrations/mcp-configs/cursor-mcp.json`
- `agent-integrations/mcp-configs/claude-code-mcp.json`

## License

All example code in this repository is licensed under the [MIT License](LICENSE).
