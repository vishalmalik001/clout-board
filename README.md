# CloutBoard

A public leaderboard where Instagram and YouTube creators pay to rank. Higher amount, higher rank.

**Status:** pre-launch. Payments run through Dodo Payments in **test mode** (test cards only, no real money).
CloutBoard does **not verify** that a listing is run by the creator. See [SECURITY.md](SECURITY.md) before going live.

## How it fits together

```
Browser (React + Vite)  ──same-origin /api/*──>  Cloudflare Worker (worker/)  ──RPC──>  Supabase Postgres
        │                                                │                                (supabase/migrations)
        └── redirect to hosted checkout ──> Dodo Payments ──signed webhook──> /api/webhooks/dodo
```

- **Frontend** (`src/`): React 18, TypeScript, Vite. The URL holds board mode and category.
- **Worker** (`worker/`): validates every request, prices claims/bids with the shared rules in `src/domain`,
  creates checkouts, verifies Dodo webhooks, serves the built site from `dist/`.
- **Database** (`supabase/`): the authoritative store. Every table has RLS on and is closed to browser keys;
  only the Worker's secret key can call the functions. A bid exists only after a verified payment.

## Requirements

- Node.js 20.19+ (`.nvmrc`) and npm

## Run it locally

```bash
npm ci                 # frontend dependencies
npm run dev            # demo mode: in-browser mock data, no backend, nothing charged
npm run typecheck
npm run lint
npm run build          # production build (http mode, see .env.production) -> dist/
```

Demo mode stores data in localStorage (`cloutboard.creators.v2`); "Reset demo data" restores the sample creators.

### Against the real API (local Worker)

```bash
cd worker
npm ci
cp .dev.vars.example .dev.vars   # fill in TEST-mode values; never commit .dev.vars
npm test                         # 55 tests: in-process Postgres with the real migrations
npm run dev                      # Worker on http://127.0.0.1:8787 (serves ../dist and /api)
# in another terminal, from the repo root:
VITE_API_MODE=http npm run dev   # Vite proxies /api to the Worker
```

### Database

```bash
npx supabase db push --remote    # apply supabase/migrations to the linked project
```
`supabase/seed.sql` holds made-up demo creators for local databases only; it is never pushed.
Tests: `supabase/tests/` (run against a throwaway Postgres).

## Configuration

| Where | Name | Notes |
|---|---|---|
| `.env.production` (public) | `VITE_API_MODE=http`, `VITE_PAYMENTS=test\|live` | Ends up in the browser bundle. No secrets. |
| `worker/wrangler.jsonc` `vars` | `SUPABASE_URL`, `DODO_ENVIRONMENT`, `DODO_PRODUCT_ID`, `PUBLIC_ORIGIN`, `VISITOR_DISPLAY_MIN` | Non-secret. |
| Worker secrets (`npx wrangler secret put NAME`) | `SUPABASE_SECRET_KEY`, `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`, `VISITOR_SALT` | Never in files, chat or git. |

## Rules in force

A new listing costs at least $5; outbidding costs at least $5 more than the current amount on the board you're viewing;
equal amounts keep the earlier listing higher; Today lists listings credited on the current UTC date; payments are capped
at $10,000 each. Visitors are counted once per device per day (salted hash, no IP stored) and shown from 100 up.

## Docs

`ARCHITECTURE.md`, `API.md` and `SECURITY.md` were written for the earlier Durable Objects/D1 plan and are being
rewritten for the Supabase + Worker design; where they disagree with this README, this README is current.
