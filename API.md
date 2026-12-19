# API

> **Outdated (December 2026):** this document describes the earlier Durable Objects/D1 plan. The current design is
> Cloudflare Worker + Supabase Postgres + Dodo Payments; see README.md. A rewrite is pending.

**Status: contracts only.** No server implements these endpoints. The in-browser mock client (`src/api/mock`) implements the
operations; the HTTP client (`src/api/http`) is written against the planned `/api/*` contract but has only been exercised against a
throwaway local stub, never a real API. Types live in `src/contracts`.

## Frontend operations (`ApiClient`, `src/api/client.ts`)

| Operation | Mock client | HTTP client → planned endpoint |
|---|---|---|
| `getLeaderboard(mode, category?)` | implemented | `GET /api/leaderboard?mode=today\|all&category=` |
| `getCreator(idOrHandle)` → profile or `null` | implemented | `GET /api/creators/:idOrHandle` (404 → `null`) |
| `searchCreators(query)` | implemented | `GET /api/search?q=` |
| `createClaim(ClaimRequest)` | implemented | `POST /api/claims` |
| `createBid(BidRequest)` | implemented | `POST /api/bids` |
| `getCategoryStats()` | implemented | `GET /api/categories` |
| `getActivity(limit?)` | implemented | `GET /api/activity?limit=` |
| `getStats()` | implemented | `GET /api/stats` |
| `resetDemoData()` | mock only, optional on the interface | never exists on the server |

Names changed from Phase 1: `claimRank` → `createClaim`, `outbidCreator` → `createBid`, `getCreatorProfile` → `getCreator`.
The unused Phase 1 `getCreator` (bare creator, no ranks) was removed.

## Classification

| Class | Operations | Rules |
|---|---|---|
| Public read | leaderboard, creator, search, categories, activity, stats | May be cached at the edge in future. Never decide bid acceptance or ranking. Freshness/invalidation: backend phase. |
| Mutation | claims, bids (later: ownership changes, payment confirmation) | Never publicly cacheable. Must be validated and serialized server-side. Responses `Cache-Control: no-store`. |

## Contracts

```ts
ClaimRequest  { handle: string; platform: "Instagram"|"YouTube"; category: Category; amount: number; mode: "today"|"all" }
ClaimResponse { creator: Creator; chargedAmount: number; created: boolean }
BidRequest    { creatorId: string; amount: number; mode: "today"|"all" }
BidResponse   { creator: Creator }
LeaderboardResponse { creators: RankedCreator[] }      CreatorProfileResponse { profile: CreatorProfile }
SearchResponse      { creators: RankedCreator[] }      CategoriesResponse     { categories: CategoryStats[] }
ActivityResponse    { activity: ActivityEntry[] }      StatsResponse          { stats: LeaderboardStats }
```

Today these are **trusted from the browser** (`amount`, `mode`, and the creator's current totals are all computed client-side). In production the
server must treat `amount` and `mode` as untrusted input and compute current bids, charged amounts, rank and timestamps itself.
The mock's `chargedAmount` is the difference to the current amount on the viewed board; the real amount charged will come from the payment phase.

`CategoryStats.freshestHoursAgo` is `number | null` (null for an empty category), because `Infinity` does not survive JSON.

## Error envelope

Every failed response uses one shape:

```json
{ "error": { "code": "BID_TOO_LOW", "message": "The minimum bid is $40." } }
```

| Code | Kind | Planned HTTP | Raised by mock today |
|---|---|---|---|
| `INVALID_HANDLE` | validation | 422 | yes |
| `AMOUNT_TOO_LOW` | validation | 422 | yes |
| `BID_TOO_LOW` | validation | 422 | yes |
| `VALIDATION_FAILED` | validation | 400 | no (client maps unknown 400/422) |
| `NOT_FOUND` | not_found | 404 | yes (bids on a missing listing) |
| `CONFLICT` | conflict | 409 | no (needs a real concurrent backend) |
| `RATE_LIMITED` | rate_limited | 429 | no |
| `INTERNAL_ERROR` | unexpected | 500 | no |
| `BAD_RESPONSE`, `NETWORK_ERROR` | unexpected / network | n/a, client-side only | no |

Messages for validation, not-found and conflict are shown to users. For 5xx and 429 the client **ignores** server text and shows a
generic message, so stack traces, database errors or internal ids can never reach the UI even if a server sends them.
Client code branches on `error.code` / `error.kind`, never on message text. The `ApiError` class is in `src/contracts/errors.ts`.

## Not implemented

All server endpoints; authentication; idempotency keys; pagination; ETag/caching headers; payment and webhook endpoints;
creator verification endpoints. `VITE_API_MODE=http` therefore fails (visibly) until the Worker API exists.
