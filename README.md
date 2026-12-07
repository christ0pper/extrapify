# Extrapify

Extrapify is structured web context infrastructure for developer teams building AI-native systems. It exposes a schema-guided extraction API and a thin MCP access layer that turn public webpages into reliable JSON for applications, jobs, and agent workflows.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS
- Supabase
- Anthropic SDK
- Upstash Redis
- Browserless
- MCP (Model Context Protocol)
- Dodo Payments

## Positioning

- Structured web context infrastructure
- Schema-guided extraction engine
- Reliable AI-native web parsing layer
- Agent-native integration surface through MCP

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `.env.example`.

3. Apply the Supabase migrations in `supabase/migrations/`.

4. Start the app:

```bash
npm run dev
```

5. Start the MCP layer when needed:

```bash
npm run mcp:start
```

## Required environment variables

See `.env.example` for the current list. The main groups are:

- Supabase: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Anthropic: `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL`
- Browserless: `BROWSERLESS_API_KEY`
- Upstash Redis: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- Payments: `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`, `DODO_PAYMENTS_ENVIRONMENT`, product IDs
- Checkout/session security: `PURCHASE_STATE_SECRET`
- Capital dashboard: optional `CAPITAL_ACCESS_PASSWORD`
- MCP bridge: `EXTRAPIFY_API_BASE_URL`, `EXTRAPIFY_API_KEY`, optional `EXTRAPIFY_API_TIMEOUT_MS`

## API

### `POST /api/v1/extract`

This is the primary extraction surface. Extrapify remains the authority for extraction routing, Browserless fallback, quota accounting, observability, and analytics.

Headers:

```http
x-api-key: sk_live_...
content-type: application/json
```

Body:

```json
{
  "url": "https://example.com/article",
  "schema": {
    "title": "string",
    "author": "string",
    "published_at": "date",
    "tags": "string[]",
    "publisher": {
      "name": "string",
      "url": "url"
    }
  },
  "mode": "auto"
}
```

Supported schema leaf types:

- `string`
- `number`
- `integer`
- `float`
- `boolean`
- `date`
- `datetime`
- `url`
- any of the above with `[]`

Response example:

```json
{
  "extracted": {
    "title": "Example title",
    "author": "Example author",
    "published_at": "2026-04-26",
    "tags": ["news", "product"],
    "publisher": {
      "name": "Example Inc",
      "url": "https://example.com"
    }
  },
  "type": "single",
  "count": 1,
  "confidence": 0.94,
  "tokens_used": 1824
}
```

## MCP integration

The MCP layer is intentionally thin and stateless. It exposes `extract_structured_data` and forwards requests to the same Extrapify extraction API used by direct HTTP clients.

- MCP server entrypoint: [mcp/server.mjs](mcp/server.mjs)
- MCP guide: [mcp/README.md](mcp/README.md)
- Claude Desktop configs:
  - [mcp/configs/claude-desktop.local.example.json](mcp/configs/claude-desktop.local.example.json)
  - [mcp/configs/claude-desktop.production.example.json](mcp/configs/claude-desktop.production.example.json)

## Docs pack

- Marketplace copy: [docs/mcp-marketplace-copy.md](docs/mcp-marketplace-copy.md)
- Install examples: [docs/mcp-install-examples.md](docs/mcp-install-examples.md)
- Schema templates: [docs/schema-templates.md](docs/schema-templates.md)
- Demo workflows: [docs/demo-workflows.md](docs/demo-workflows.md)

## Operational notes

- API keys are stored only as SHA-256 hashes in the database.
- Remote fetches are restricted to public `http` and `https` targets and reject private-network destinations.
- Browserless fallback is used automatically when lightweight extraction is insufficient.
- Distributed per-key rate limiting is enforced through Upstash Redis.
- Usage consumption is enforced through a database RPC to avoid read/modify/write races.
- Checkout delivery state is kept server-side; raw API keys are no longer carried in return URLs.
- Dashboard key rotation is intentionally disabled until a stronger authenticated account model is added.

## Scripts

```bash
npm run dev
npm run build
npm run mcp:start
npm run start
npm run lint
```

## Testing

```bash
npm test          # vitest
npm run lint
npm run typecheck
```

## License

MIT. See [LICENSE](LICENSE).
