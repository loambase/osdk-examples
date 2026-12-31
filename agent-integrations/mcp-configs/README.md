# AI Coding Agent MCP Configs (`agent-integrations/mcp-configs`)

> Drop-in Model Context Protocol (MCP) configs for Cursor, Claude Code, WorkBuddy, Trae, and Doubao Workspace.

## Quick Spec

| Dimension | Details |
| :--- | :--- |
| **Covers** | MCP STDIO Bridge · OAuth 2.1 Streamable HTTP · AI Agent Integration |
| **SDK Package** | `@loambase/osdk-cli@^0.2.0 mcp` (STDIO) & `https://mcp.loambase.com/mcp` (OAuth 2.1) |
| **CLI Generated Dir** | Run `osdk generate --agents-md` to pair with MCP |
| **Auth / Env** | STDIO: `LOAMBASE_BASE_URL`, `LOAMBASE_TOKEN`, `LOAMBASE_WORKSPACE_ID`; HTTP: OAuth 2.1 |
| **Site Guide** | https://loambase.com/zh/docs/osdk/cli · https://loambase.com/zh/docs/osdk/env-setup |

## Quick Run

```bash
mkdir -p .cursor && cp cursor-mcp.json .cursor/mcp.json
npx @loambase/osdk-cli mcp --profile default
cp claude-code-mcp.json .mcp.json
```

## File Index & Schema Contract

- [`cursor-mcp.json`](./cursor-mcp.json) — Cursor STDIO bridge config
- [`claude-code-mcp.json`](./claude-code-mcp.json) — Claude Code STDIO bridge config
- [`workbuddy-mcp.json`](./workbuddy-mcp.json) — OAuth 2.1 Streamable HTTP (also `trae-mcp.json`, `doubao-mcp.json`)
- **Schema & 27-Operator Contract**: [`schema/README.md`](../../schema/README.md)
