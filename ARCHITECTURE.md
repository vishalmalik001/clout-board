# Architecture

> **Outdated (December 2026):** this document describes the earlier Durable Objects/D1 plan. The current design is
> Cloudflare Worker + Supabase Postgres + Dodo Payments; see README.md. A rewrite is pending.

## 1. Current architecture (what actually exists)

A React 18 + TypeScript + Vite single-page app. There is **no backend**. The "API" is an in-browser mock that keeps all state in
memory and in `localStorage` (`cloutboard.creators.v2`).

```
components / pages  ──>  hooks (UI state)  ──>  api (ApiClient interface)  ──>  mock client ──> localStorage
        │                                              ▲                            │
        └── URL (react-router) owns board mode/category │                            └─> domain (pure rules)
                                          contracts (types, errors) shared by all
```

| Module | Owns |
|---|---|
| `components/`, `pages/` | Rendering and local form state. No HTTP, no business rules. Pages read board mode/category from the URL. |
| `hooks/` | `useLeaderboard` (load/claim/outbid/reset + stale-response guard), `useSearch`, dialogs, countdown. |
| `api/client.ts` | The `ApiClient` interface: the only thing hooks/components depend on. |
| `api/index.ts` + `config.ts` | Picks the active client from validated public config (`VITE_API_MODE`, default `mock`). No automatic fallback. |
| `api/mock/` | Seed data, localStorage persistence, the in-browser "database". Demo only. |
| `api/http/` | Opt-in HTTP client for a future Worker. Not enabled by default; its server does not exist. |
| `contracts/` | Request/response types, endpoint paths, `ApiError` and error codes. Framework-free. |
| `domain/` | Pure rules: `rankCreators`, claim/bid validation and pricing, handle normalization, category list, `MIN_BID`/`MIN_OUTBID_INCREMENT`. No I/O. |
| URL | Source of truth for board mode and category. |

Ranking, validation and persistence all run in the browser today. That is a demo property, not a design to keep.

### Limitations

- Anyone can edit state; no authority, auth, payments, ownership checks, concurrency control, or real-time sync.
- The Today board **never actually resets** (there is no date logic in the mock); the Rules page describes the intended production behaviour.
  The header countdown to UTC midnight is cosmetic.
- Visitor count is a static placeholder; activity and totals are derived from mock data only.
- A few components fetch via `api` inside effects without a `.catch`; harmless on the mock (it never rejects), but must be handled
  before http mode is used for real (see section 8).

## 2. Target architecture (planned, not built)

```
            Browser (React SPA, static assets)
                       │  same-origin  /api/*
        ┌──────────────▼───────────────┐
        │ Cloudflare: DNS, CDN/cache,   │   public GET responses may be edge-cached
        │ WAF, rate limiting            │   mutations never cached
        └──────────────┬───────────────┘
                       ▼
        ┌──────────────────────────────┐
        │ Worker (stateless API)        │  routing, input validation, authn/z, error envelope
        └───┬───────────┬──────────┬───┘
            ▼           ▼          ▼
   Durable Object     D1        R2 (only if a real need appears)
   (SQLite, one per   relational  e.g. uploaded assets
   leaderboard:       data        Queues/Workers: async jobs
   serialized bids,                (payment webhooks, verification, notifications)
   authoritative rank)
```

| Component | Responsibility |
|---|---|
| Worker | Parse/validate requests with the shared `contracts` + `domain` rules, authenticate, route reads/writes, return the error envelope. Holds no state. |
| SQLite Durable Object | The single writer for a leaderboard period: applies claims/bids one at a time, assigns server timestamps, enforces idempotency keys, produces authoritative ranking. |
| D1 | Creators, accounts, ownership, payment records, historical periods, audit log. |
| R2 | Only if user-uploaded assets become a real requirement. Not needed now. |
| Queue | Async work (webhook processing, verification, notifications). Only when those features exist. |

## 3. Request flow

Today: `component → hook → api.<op>() → mockClient → domain rules → localStorage → Promise result → hook state → render`.

Planned: `component → hook → api.<op>() → http client → fetch /api/... → Cloudflare → Worker → (public read: cache/D1/DO) | (mutation: DO) → JSON or error envelope → typed ApiError → UI message`.
The UI code is identical in both; only the active `ApiClient` differs.

## 4. Data authority

React must never be the authority for: current bid, creator ownership, payment status, final ranking, successful-bid timestamps, or
mutation idempotency. In this phase the browser *is* all of those (demo). In production the Durable Object owns bids, rank and timestamps,
D1 owns ownership/payment records, and the client only displays what the server returns.

`src/domain` is deliberately pure so the same rules can be imported by the Worker/DO, but a rule running in the browser is a UX hint only.
Production mutations must re-run them server-side inside the serialized section. No production ranking engine exists, and nothing here is concurrency-safe.

## 5. Daily vs all-time model (planned; no schema or migrations exist)

- A **daily period** is keyed by a UTC date id such as `2026-09-28`. Each period has its own per-creator amounts. A new UTC day starts a new period;
  old periods are **retained** (never physically deleted) for history.
- **All-time** is the cumulative authoritative total per creator, maintained separately from any single period so closing a day never changes it.
- Today board = current period amounts > 0; All-time board = cumulative totals. Ties keep the earlier successful bid higher, matching today's stable sort,
  which will need an authoritative server timestamp/sequence to be well-defined.

## 6. Caching and invalidation (planned)

Public reads (leaderboard, creator profile, categories, public activity) may be edge-cached for short periods; durations and invalidation
(e.g. purge or short TTL after a mutation) are decided in the backend phase. Mutations (claims, bids, ownership, payment confirmation) are never publicly
cacheable and send `no-store`. A cached read can be stale, so it must never decide bid acceptance or ranking: those always come from the Durable Object.
User-specific responses must not enter a shared cache. No caching code exists.

## 7. Concurrency strategy for bidding (planned)

Route every mutation for a leaderboard to one SQLite-backed Durable Object, which processes them sequentially: validate against current authoritative
state, apply, persist, assign timestamp, return. Clients send an idempotency key so retries/replays cannot double-apply. Scaling to many leaderboards
(per category/period) shards by object id. Load behaviour is **unproven**; this design has not been built or load-tested, and no capacity claim is made.

## 8. Local development and deployment direction

- Today: `npm run dev`, mock mode, no credentials.
- Later: `wrangler dev` runs the Worker with **local** simulated D1/DO state (persisted under `.wrangler/`, git-ignored); remote resources are used only on explicit request.
  Vite serves the SPA and proxies `/api` to the local Worker. Secrets go in `.dev.vars` (git-ignored; commit only `.dev.vars.example`) and Cloudflare secrets in deployed environments.
- Deploy via Wrangler from GitHub Actions. None of this is configured; no `wrangler.toml` exists because it cannot be validated offline and would add unvalidated bindings.
- Before enabling http mode for real: add `.catch` handling to fire-and-forget API calls in `ActivityFeed`, `RankingSidebar`, `StatsSection`, `AboutPage`, `BoardPage` and `useSearch` so failures show error states.

## 9. Explicitly unimplemented

Worker, API endpoints, Durable Objects, D1 schema/migrations, R2, Queues, Wrangler config, authentication, creator verification, OAuth,
payments and webhooks, rate limiting/WAF rules, caching, real-time updates, analytics/click tracking, daily reset, CI/CD, deployment, automated tests.
