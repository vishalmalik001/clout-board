# CloutBoard

A public leaderboard where Instagram and YouTube creators pay to rank. Higher amount, higher rank.

> **This is a demo.** It processes **no real payments**, does **not verify** that a handle belongs to the person claiming it,
> and has **no backend**: all data lives in your browser's `localStorage`. Visitor figures are static placeholders.
> Nothing in it is production-ready. See [SECURITY.md](SECURITY.md).

## Requirements

- Node.js 20.19+ (React Router 7 and Vite 6 need Node 20+) and npm

## Commands

```bash
npm install          # install dependencies
npm run dev          # Vite dev server with hot reload
npm run typecheck    # tsc --noEmit (strict)
npm run lint         # ESLint
npm run build        # tsc -b && vite build -> dist/
npm run preview      # serve the production build locally
```

Run `npm run` with no arguments to list every script, or read the `scripts` block in `package.json`.
There is no automated test suite yet.

## Which API is active locally?

By default the app uses the **mock API** (`src/api/mock`): no network requests are made.
`VITE_API_MODE=http` (see `.env.example`) switches to the HTTP client, which calls same-origin `/api/*`.
**No server implements `/api/*` yet**, so http mode shows error states. There is no silent fallback between the two.
Configuration is validated once at startup (`src/config.ts`); an invalid value throws a clear error.

## Demo behaviour

- Data is stored under the localStorage key `cloutboard.creators.v2`. "Reset demo data" (bottom of the board) restores the seed.
- Rules in force: a new listing costs at least $5; outbidding costs at least $5 more than the current amount on the board you're
  viewing; equal amounts keep the earlier listing higher; Today lists only creators with a bid today.
- The Today board does not reset at midnight in this demo. That is a production rule, described in the Rules page and `ARCHITECTURE.md`.
- The board mode and category live in the URL (`?mode=all`, `?category=Gaming`); the default is Today.

## Project structure

```
src/
  components/   presentation only
  pages/        route-level screens
  hooks/        UI state (useLeaderboard, useSearch, ...)
  api/          ApiClient interface, mock implementation, opt-in HTTP client
  contracts/    request/response types, endpoint paths, error model (shared with a future Worker)
  domain/       pure rules: ranking, bid/claim validation, handle normalization
  types/        shared data types
  config.ts     validated public configuration
  utils/        formatting helpers
```

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): current vs target architecture, data ownership, planned Cloudflare design
- [API.md](API.md): operations, contracts, error envelope, planned `/api/*` mapping (and what is *not* implemented)
- [SECURITY.md](SECURITY.md): current posture, threat model, gaps to close before production

## Future Cloudflare direction (not implemented)

Planned: Workers for the API, SQLite-backed Durable Objects for serialized bidding, D1 for relational data, Cloudflare DNS/CDN/WAF/rate limiting,
deployed with Wrangler from CI. Local development will use `wrangler dev` with **local** simulated bindings; **remote** resources
are only touched when explicitly requested. No `wrangler.toml`, Worker, or bindings exist in this repository yet, because none can be
validated until the backend phase. No Cloudflare account or credentials are needed to work on this project today.
