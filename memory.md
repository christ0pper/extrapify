# memory.md - Extrapify Current State

> This file is the working memory for the project.
> It should reflect the real codebase, not the original plan.

---

## Product Snapshot

**Name:** Extrapify

**What it does:**  
Extrapify is a developer SaaS/API product that fetches webpage content, extracts readable text, sends a reduced version to an LLM, and returns structured JSON based on a user-provided schema.

**Primary API endpoint:**
```http
POST /api/v1/extract
```

**Other product surfaces:**
- landing page
- docs page
- dashboard
- checkout and payment completion flow
- internal capital metrics page

---

## Current Stack

| Layer | Current choice |
|---|---|
| Framework | Next.js 16.2.4 App Router |
| Styling | Tailwind CSS |
| Database | Supabase Postgres |
| LLM | Anthropic Claude |
| Payments | Dodo Payments |
| Deployment | Vercel |
| Auth for API | `x-api-key` header |
| Auth for dashboard | server-side dashboard session cookie |

---

## Current Architecture

### Extraction flow

1. Client sends `POST /api/v1/extract` with:
   - `x-api-key`
   - `url`
   - `schema`
   - optional mode
2. API validates request shape with strict schema parsing in `lib/extract-schema.ts`
3. API atomically reserves quota through Supabase RPC in `lib/api-key-consumption.ts`
4. Remote URL is validated and fetched through SSRF-safe guards in `lib/http-safety.ts`
5. HTML is reduced to readable text with `lib/extract.ts`
6. Claude is called from `app/api/v1/extract/route.ts`
7. Model output is validated against the requested schema
8. Extraction result is logged to `public.extractions`
9. Usage/refund events are written to `public.credit_ledger`
10. API returns structured JSON plus confidence and token usage

### Dashboard flow

1. User enters API key once on `/dashboard`
2. `POST /api/v1/dashboard/session` validates the raw key
3. Server creates a dashboard session in `public.dashboard_sessions`
4. Browser receives encrypted HttpOnly cookie
5. Subsequent dashboard reads use the server-side session, not the raw API key

### Payment flow

1. Checkout is created through `POST /api/payments/checkout`
2. Landing purchases create a new pending API key
3. Dashboard purchases bind to the authenticated dashboard session
4. Checkout state is stored server-side in `public.checkout_sessions`
5. Dodo webhook hits `POST /api/payments/webhook`
6. Webhook is deduplicated through `public.webhook_events`
7. Purchase fulfillment uses an atomic credit-grant RPC
8. Purchase history and checkout session state are updated

---

## Security Hardening Already Implemented

### Extraction API

- strict request validation in `lib/extract-schema.ts`
- strict model output validation in `lib/extract-schema.ts`
- SSRF protections in `lib/http-safety.ts`
  - only `http/https`
  - no embedded credentials
  - only standard ports
  - blocks private, loopback, link-local, and internal IP targets
  - validates redirects
  - enforces content-type checks
  - enforces response byte caps
  - request timeout for remote fetches
- atomic quota reservation via `consume_api_key_request`
- refund on failed extraction via `adjust_api_key_usage`
- per-IP route throttling for extraction requests
- request IDs added to extraction responses
- structured extraction logging via `lib/observability.ts`

### Dashboard auth

- raw API key is no longer used as an ongoing dashboard credential
- dashboard now uses server-side session records in `public.dashboard_sessions`
- dashboard top-ups no longer trust hidden raw key form fields
- dashboard extractions route now requires a dashboard session
- key regeneration remains disabled until a stronger product-level identity model exists

### Payments and billing

- raw API keys are no longer placed in return URLs
- checkout state moved server-side into `public.checkout_sessions`
- encrypted access cookie gates secure key reveal after purchase
- webhook idempotency added with `public.webhook_events`
- fulfillment no longer directly mutates credits from route code
- atomic credit grants now flow through `grant_api_key_credits`
- append-only billing audit table added: `public.credit_ledger`
- purchase history is fail-closed instead of silently ignored

### Sensitive routes

- checkout creation has DB-backed route rate limiting
- capital login has DB-backed route rate limiting
- dashboard login has DB-backed route rate limiting
- webhook handling uses safer structured logging

### Platform hardening

- environment validation added in `lib/env.ts`
- security headers added in `next.config.ts`
- no-op `proxy.ts` removed
- old URL-based checkout state helper removed

---

## Database State

### Existing / committed migrations

- `supabase/migrations/20260517190000_create_purchase_history.sql`
- `supabase/migrations/20260517213000_harden_core_schema.sql`
- `supabase/migrations/20260518091500_production_api_stability.sql`

### Important tables now in play

- `public.api_keys`
- `public.extractions`
- `public.purchase_history`
- `public.checkout_sessions`
- `public.webhook_events`
- `public.dashboard_sessions`
- `public.request_rate_limits`
- `public.credit_ledger`

### Important RPCs now in play

- `public.consume_api_key_request`
- `public.adjust_api_key_usage`
- `public.claim_rate_limit_slot`
- `public.grant_api_key_credits`

---

## Important Files

### Core API

- `app/api/v1/extract/route.ts`
- `lib/extract-schema.ts`
- `lib/http-safety.ts`
- `lib/api-key-consumption.ts`
- `lib/extract.ts`

### Dashboard

- `app/api/v1/dashboard/route.ts`
- `app/api/v1/dashboard/session/route.ts`
- `app/api/v1/extractions/route.ts`
- `lib/dashboard-session.ts`
- `lib/dashboard-data.ts`
- `components/dashboard/DashboardClient.tsx`
- `app/dashboard/page.tsx`

### Payments

- `app/api/payments/checkout/route.ts`
- `app/api/payments/webhook/route.ts`
- `app/checkout/complete/page.tsx`
- `app/checkout/cancel/page.tsx`
- `app/checkout/cleanup/route.ts`
- `lib/checkout-session.ts`
- `lib/payment-fulfillment.ts`
- `lib/purchase-history.ts`
- `lib/webhook-events.ts`
- `lib/dodo.ts`

### Shared security / ops

- `lib/env.ts`
- `lib/crypto.ts`
- `lib/observability.ts`
- `lib/request-rate-limit.ts`
- `lib/supabase.ts`
- `next.config.ts`

---

## Current Behavior and Semantics

### Extraction API

**Route:** `POST /api/v1/extract`

**Auth:** `x-api-key`

**Expected failure classes:**
- `400` invalid JSON or invalid request body
- `401` missing or invalid API key
- `402` credits exhausted
- `415` unsupported remote content type
- `422` extraction validation failure or unusable remote response
- `429` API key or IP rate limit
- `500` internal failure
- `504` remote fetch timeout

### Dashboard

**Login route:** `POST /api/v1/dashboard/session`  
**Session check:** `GET /api/v1/dashboard/session`  
**Logout:** `DELETE /api/v1/dashboard/session`  
**Dashboard data:** `GET /api/v1/dashboard`  
**Recent extractions:** `GET /api/v1/extractions`

### Payments

**Checkout:** `POST /api/payments/checkout`  
**Webhook:** `POST /api/payments/webhook`

Dashboard top-ups now depend on an authenticated dashboard session and no longer accept a client-supplied `existingApiKey`.

---

## Verification Status

These have been verified locally after the latest hardening pass:

- `npm run lint` passes
- `npm run build` passes

---

## Current Launch Blockers

These are the main remaining operational blockers before public launch with real payments:

1. Apply the committed Supabase migrations to the real project database.
2. Confirm the new tables and RPCs exist in production:
   - `dashboard_sessions`
   - `request_rate_limits`
   - `credit_ledger`
   - `claim_rate_limit_slot`
   - `grant_api_key_credits`
3. End-to-end test Dodo webhook delivery against the deployed environment.
4. Confirm purchase fulfillment and refund behavior under retries and webhook duplication.
5. Decide whether to keep the capital page password flow at all, since it is still not full admin auth.
6. Add production alerting / external log drain if needed beyond structured server logs.

---

## Known Product Constraints

- API keys are still the only product-facing identity for extraction access.
- Dashboard sessions are now safer, but there is still no full user account model for customers.
- API key regeneration is intentionally disabled until a stronger account ownership model exists.
- Billing is now auditable, but subscriptions are not implemented.
- Credit packs are the current billing model.

---

## What Changed Recently

### First hardening wave

- added environment validation
- added SSRF-safe remote fetching
- added strict extraction request and model output validation
- added atomic API key quota reservation/refund
- moved checkout state server-side
- added webhook idempotency
- added security headers
- removed raw key from checkout URLs

### Second hardening wave

- added server-side dashboard sessions
- removed raw key dependence from dashboard reads and dashboard top-ups
- added `credit_ledger`
- added DB-backed public route rate limiting
- added structured observability helpers and request IDs
- added capital login rate limiting
- updated extraction logging for usage and refunds

---

## Current Open Questions

- Should Extrapify add full customer auth with Supabase Auth before launch, or keep the product API-key-first for now?
- Should the capital page be replaced with proper admin auth and RBAC before deploy?
- Should credit balance eventually derive from ledger aggregation instead of cached counters?
- Do we want subscription billing later, or keep prepaid credits as the only monetization model?

---

## Ground Truth Reminder

If `memory.md` and the code disagree, trust the code and update `memory.md` again.
