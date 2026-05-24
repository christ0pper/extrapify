# Extrapify MCP Install Examples

## Local development

1. Install dependencies:

```bash
npm install
```

2. Start the Extrapify API locally:

```bash
npm run dev
```

3. In another terminal, start the MCP server:

```bash
npm run mcp:start
```

4. Point Claude Desktop at the local config:

Config file: [../mcp/configs/claude-desktop.local.example.json](../mcp/configs/claude-desktop.local.example.json)

## Production API target

If you want the local MCP server to talk to a deployed Extrapify environment, use:

Config file: [../mcp/configs/claude-desktop.production.example.json](../mcp/configs/claude-desktop.production.example.json)

## Required environment variables

- `EXTRAPIFY_API_BASE_URL`
- `EXTRAPIFY_API_KEY`
- Optional: `EXTRAPIFY_API_TIMEOUT_MS`

## Validation commands

```bash
npm run build
npm run mcp:start
```

## Claude Desktop notes

- The MCP process is local stdio.
- Extrapify remains the remote extraction authority.
- Tool discovery should expose `extract_structured_data`.
