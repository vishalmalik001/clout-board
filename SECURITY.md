# Security

> **Outdated (December 2026):** this document describes the earlier Durable Objects/D1 plan. The current design is
> Cloudflare Worker + Supabase Postgres + Dodo Payments; see README.md. A rewrite is pending.

**This application is not production-secure.** It is a client-only demo. This document records the current posture and what must exist first.

## Current posture (demo)

| Area | Today |
|---|---|
| Trust | The browser is the only "server". Anyone can edit localStorage or call the mock functions in DevTools and set any bid, rank or timestamp. |
| Validation | Handle normalization/regex and minimum-amount checks run in the browser only (`src/domain`). They are UX guards, not security controls. |
| XSS | React escapes all rendered text; there is no `dangerouslySetInnerHTML` or `innerHTML` (verified by search). Handles are validated against `^@[A-Za-z0-9._-]{2,30}$`. Avatar colours/initials are derived, not injected. localStorage content is only type-checked shallowly before use. |
| Secrets | None exist. Only public `VITE_*` config, validated in `src/config.ts`, which only accepts same-origin API paths. |
| Errors | The HTTP client maps every response to a typed `ApiError`; 5xx/429 text is never shown. |
| Payments, auth, ownership | None. Anyone can list any handle. |
| Headers/CSP | None configured. |

## Trust boundaries

```
Browser (untrusted) ── HTTPS ──> Cloudflare edge (WAF, rate limit, cache: public reads only)
                                   └─> Worker (validates everything, authenticates, authorizes)
                                         ├─> Durable Object (serialized mutations; authoritative bids/ranking)
                                         ├─> D1 (relational data)
                                         └─> payment provider / platform APIs (webhooks verified; separate phase)
```

Everything left of the Worker is untrusted input. The server never trusts the browser for current bid, ranking, payment status, ownership,
identity, eligibility, amount charged, or daily ranking state. **None of the right-hand side exists yet.**

## Threats and planned controls (all PLANNED unless noted)

| Threat | Planned control |
|---|---|
| Malformed input | Re-validate every field in the Worker (shared pure rules from `src/domain`), reject unknown fields, cap sizes. |
| Forged bid/amount/rank | Server computes everything from authoritative state; client only sends intent. |
| Race conditions / double spend | One Durable Object per leaderboard serializes mutations; clients send an idempotency key; replays return the original result. |
| SQL injection | D1 prepared statements with bound parameters only; no string-built SQL. |
| XSS | Keep React escaping; add a strict Content-Security-Policy; validate/normalize stored handles and descriptions server-side. |
| CSRF | Only relevant once cookie sessions exist: `SameSite` cookies plus an origin check or token on mutations; prefer same-origin `/api`. |
| Impersonation / claiming someone else's handle | Creator verification (platform OAuth or proof-of-control) before ownership. Not designed yet. |
| Unauthorized ownership change | Server-side authorization on every ownership mutation, audit log. |
| Automated bidding / abuse | Cloudflare rate limiting and WAF rules, per-IP and per-account limits, bot signals; the `RATE_LIMITED` code exists in the contract. |
| Payment fraud / webhook spoofing | Verify provider webhook signatures against a Worker secret, process each event id once, never trust a client's "paid" claim. |
| Secret leakage | Secrets only as Cloudflare Worker secrets / `.dev.vars` (git-ignored; only `.dev.vars.example` may be committed). Never in `VITE_*`, source, or logs. |
| Cache leakage | Only public, identical-for-everyone GETs are cacheable. Mutations and any user-specific response send `Cache-Control: no-store`; no `Vary`-less caching of authenticated responses. |
| Information disclosure | Generic 5xx messages (client already enforces this), no stack traces or internal ids in responses, structured server-side logging. |

## Gaps to close before production

1. Server-side validation, authorization and serialized mutations (backend phase).
2. Authentication and creator verification.
3. Real, verified payment flow with webhook signature checks and idempotency.
4. Rate limiting / WAF / abuse handling.
5. CSP and security headers; dependency audit (`npm audit`) in CI.
6. Moderation for listed accounts and descriptions (the Rules page forbids some content; nothing enforces it).
7. Secret management and environments (local / preview / production) with no credentials in the repo.
8. A security review and load testing before any claim of production readiness or scale.
