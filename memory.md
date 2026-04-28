# memory.md - Structured Extraction API

> This file is the single source of truth for this project.
> Load it at the start of every Cursor session.

---

## What We Are Building

A single-purpose API that takes a URL and a JSON schema, fetches the page, and returns clean structured data.

**Core value proposition:** Agents and developers stop wasting tokens cramming raw HTML into LLM prompts. They call one endpoint, define what they want, and get back validated JSON.

---

## The Product

**Name:** TBD (working title: ExtractAPI)

**Single endpoint:**
```
POST /v1/extract
```

**Request:**
```json
{
  "url": "https://example.com/product-page",
  "schema": {
    "title": "string",
    "price": "number",
    "in_stock": "boolean",
    "published_date": "date"
  }
}
```

**Response:**
```json
{
  "extracted": {
    "title": "iPhone 15 Pro",
    "price": 999,
    "in_stock": true,
    "published_date": "2024-09-22"
  },
  "confidence": 0.95,
  "tokens_used": 2400
}
```

**Auth:** `x-api-key` header on every request.

**Error codes to implement:**
- `401` - invalid or missing API key
- `402` - credits exhausted
- `422` - schema validation failed
- `429` - rate limited
- `500` - extraction failed (page unreachable or Gemini error)

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | Next.js 14 (App Router) | API routes + landing page in one repo |
| Deployment | Vercel | Zero config, edge functions available |
| Database | Supabase (Postgres) | API key storage, usage tracking |
| AI Engine | Gemini | Current extraction model in use |
| Payments | Stripe Checkout | Credit pack purchases |
| HTML parsing | @mozilla/readability + custom tag stripper | Reduce token count before LLM call |
| JS rendering | Puppeteer (fallback only) | Only invoke if plain fetch returns empty body |

---

## Supabase Schema

```sql
-- API Keys table
create table api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  key_hash text not null unique,
  tier text default 'free',
  requests_used integer default 0,
  requests_limit integer default 50,
  created_at timestamptz default now()
);

-- Extractions log
create table extractions (
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid references api_keys(id),
  url text not null,
  schema jsonb not null,
  result jsonb,
  tokens_used integer,
  cost_usd numeric(10, 6),
  status text, -- 'success' | 'failed' | 'partial'
  created_at timestamptz default now()
);
```

---

## Core Extraction Logic (Pseudocode)

```
1. Validate API key -> check api_keys table -> reject if missing or over limit
2. Fetch URL -> plain fetch() first
   -> if body is empty or <500 chars -> fallback to Puppeteer
3. Clean HTML -> strip scripts, styles, nav, footer -> run through @mozilla/readability
4. Build Gemini prompt:
   SYSTEM: "You are a structured data extractor. Return only valid JSON matching the schema. No explanation."
   USER: "Schema: {schema}\n\nContent:\n{cleaned_text}"
5. Call Gemini -> max output tokens: 1000
6. Parse response -> validate all schema fields are present -> calculate confidence (filled fields / total fields)
7. Log to extractions table (url, schema, result, tokens, cost)
8. Increment api_keys.requests_used
9. Return { extracted, confidence, tokens_used }
```

---

## Unit Economics

| Item | Value |
|---|---|
| Avg tokens per extraction | ~2,000 in + ~500 out |
| Cost per extraction | Track after Gemini usage stabilizes |
| Charge per extraction | $0.02 |
| Gross margin per call | Recalculate once Gemini model choice is finalized |

---

## Pricing (v1 - Credits Only, No Subscriptions)

| Pack | Credits | Price | Per Call |
|---|---|---|---|
| Starter | 500 | $10 | $0.02 |
| Growth | 1,500 | $25 | $0.017 |
| Scale | 6,000 | $80 | $0.013 |

Free tier: 50 calls on signup. No credit card required.

---

## File Structure

``` 
/
/app/
  /api/
    /v1/
      /extract/
        route.ts        <- core endpoint
  page.tsx              <- landing page
  /docs/
    page.tsx            <- API documentation
  /dashboard/
    page.tsx            <- API key + usage (minimal)
/lib/
  supabase.ts           <- supabase client
  validate-api-key.ts   <- middleware
  fetch-page.ts         <- fetch + puppeteer fallback
  clean-html.ts         <- readability + tag stripping
  extract.ts            <- Gemini call + schema validation
  stripe.ts             <- checkout + webhook handler
middleware.ts           <- api key check on /api/* routes
memory.md               <- this file
```

---

## Build Order (Strict)

- [ ] **Hour 1** - Scaffold Next.js project. Build `/v1/extract` with hardcoded API key. Get a working extraction response in terminal.
- [ ] **Hour 2-3** - Add Supabase. Implement real API key auth. Log extractions to DB.
- [ ] **Hour 4-5** - Add Puppeteer fallback. Add @mozilla/readability for HTML cleaning.
- [ ] **Day 2 AM** - Stripe credit packs. Webhook to increment `requests_limit`. Supabase Auth on signup.
- [ ] **Day 2 PM** - Landing page (one page). Docs page (one page). Live curl example on both.
- [ ] **Day 3** - MCP server wrapping the API. Submit to glama.ai and MCP directory.

---

## What NOT to Build in v1

- Schema builder UI
- Extraction history dashboard
- Batch endpoint (`/v1/extract/batch`)
- Webhook delivery
- Team/org accounts
- JS rendering by default (Puppeteer is fallback ONLY)
- Support for file uploads (PDF, DOCX) - future
- Subscription tiers - credits only in v1

---

## MCP Server (Day 3)

Build an MCP server that wraps the API so Gemini-compatible agents and editors can call it natively.

**Tool definition:**
```json
{
  "name": "extract_structured_data",
  "description": "Extract structured JSON from any URL. Define the schema, get back clean data. Use for scraping product pages, articles, job listings, company data, or any web content.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "url": { "type": "string", "description": "The URL to extract data from" },
      "schema": {
        "type": "object",
        "description": "Key-value pairs where keys are field names and values are types: string, number, boolean, date"
      }
    },
    "required": ["url", "schema"]
  }
}
```

**Distribution after shipping MCP:**
1. Submit to glama.ai MCP directory
2. Submit to mcp.so
3. Post in r/ClaudeAI and r/cursor with a demo
4. Write a short tutorial: "Extract structured data from any website in your Claude/Cursor agent"

---

## Validation Criteria (Week 1)

**Green signal:** A user calls the endpoint 50+ times in their first 48 hours.
**Red signal:** Users sign up but never call the endpoint.

Do not build anything new until the green signal appears.

---

## Distribution Channels (in order)

1. Hacker News Show HN post on launch day
2. glama.ai + mcp.so (MCP directory listings)
3. RapidAPI marketplace listing
4. LangChain / LlamaIndex community Discord
5. Cursor community forum
6. Tutorial blog post targeting: "structured data extraction API" keyword

---

## Key Decisions Made

| Decision | Choice | Reason |
|---|---|---|
| LLM model | Gemini | Current model in use |
| Pricing model | Credits (not subscription) | Matches agent usage patterns |
| Auth method | API key in header | Agents can't do OAuth flows |
| HTML cleaning | Readability first | Token reduction = cost reduction |
| Deployment | Vercel | Fastest path to public URL |
| MCP | Yes, Day 3 | Code-level distribution moat |

---

## Open Questions (Decide Before Building)

- [ ] What is the product name / domain?
- [ ] What is the free tier limit? (currently set to 50 calls)
- [ ] Do we support CSS selectors in v1 or only full-page extraction?
- [ ] Rate limit per API key: calls/minute? (suggest: 10 req/min on free, 60 on paid)
