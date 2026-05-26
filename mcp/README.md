# Extrapify MCP Server

This directory contains Extrapify's thin, stateless MCP access layer.

Extrapify's MCP surface is designed for developer infrastructure use cases:

- structured web context inside agent workflows
- schema-guided extraction from public webpages
- reliable AI-native web parsing without duplicating business logic in the MCP process

## Scope

- The MCP layer forwards requests to Extrapify's existing API.
- Extrapify remains the source of truth for extraction, quotas, analytics, Browserless behavior, and billing.
- The MCP server currently exposes only `extract_structured_data`.

## Design principles

- Thin: MCP only handles protocol concerns and request forwarding.
- Stateless: no local quota state, cache authority, or extraction logic.
- Extensible: new tools can be added without changing the current extraction flow.
- Compatible: works with Claude Desktop through a standard stdio transport.

## Environment variables

- `EXTRAPIFY_API_BASE_URL`
- `EXTRAPIFY_API_KEY`
- Optional: `EXTRAPIFY_API_TIMEOUT_MS`

This repository also exposes a static Smithery server card at `/.well-known/mcp/server-card.json` for scanner compatibility.

## Run locally

```bash
npm run mcp:start
```

## Available tool

### `extract_structured_data`

Retrieve structured web context from a public webpage using Extrapify's schema-guided extraction engine.

## Claude Desktop command

Use the MCP server as a stdio command. Example configs are checked into:

- [configs/claude-desktop.local.example.json](configs/claude-desktop.local.example.json)
- [configs/claude-desktop.production.example.json](configs/claude-desktop.production.example.json)

Inline example:

```json
{
  "mcpServers": {
    "extrapify": {
      "command": "node",
      "args": ["C:/Users/Chris/OneDrive/Desktop/extrapify/mcp/server.mjs"],
      "env": {
        "EXTRAPIFY_API_BASE_URL": "http://localhost:3000",
        "EXTRAPIFY_API_KEY": "sk_live_..."
      }
    }
  }
}
```

## Additional docs

- Marketplace copy: [../docs/mcp-marketplace-copy.md](../docs/mcp-marketplace-copy.md)
- Install examples: [../docs/mcp-install-examples.md](../docs/mcp-install-examples.md)
- Schema templates: [../docs/schema-templates.md](../docs/schema-templates.md)
- Demo workflows: [../docs/demo-workflows.md](../docs/demo-workflows.md)

## Extensibility

Future tools should be added as separate modules under `mcp/tools/` and exported through `mcp/tool-registry.mjs`.
