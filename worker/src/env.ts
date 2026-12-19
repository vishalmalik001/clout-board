/**
 * Worker configuration. Plain values come from wrangler.jsonc `vars`; secrets are set with
 * `wrangler secret put NAME` (production) or `.dev.vars` (local, git-ignored). Nothing secret is in source.
 */
export interface Env {
  // vars
  SUPABASE_URL: string;
  DODO_ENVIRONMENT: string; // "test_mode" | "live_mode"
  DODO_PRODUCT_ID: string; // one-time product with Pay What You Want enabled
  PUBLIC_ORIGIN: string; // e.g. https://cloutboard.com — used for return URLs and the Origin check
  VISITOR_DISPLAY_MIN: string; // hide the visitor figure until it reaches this
  // secrets
  SUPABASE_SECRET_KEY: string; // service role / secret key: bypasses RLS, never sent to the browser
  DODO_API_KEY: string;
  DODO_WEBHOOK_SECRET: string; // "whsec_..."
  VISITOR_SALT: string; // random string; makes visitor hashes unlinkable to IPs
  // bindings
  ASSETS: Fetcher;
  MUTATION_LIMITER?: RateLimit; // per-IP limit for checkout and visit pings
}

export interface Config {
  supabaseUrl: string;
  supabaseKey: string;
  dodoBaseUrl: string;
  dodoApiKey: string;
  dodoProductId: string;
  dodoWebhookSecret: string;
  publicOrigin: string;
  visitorDisplayMin: number;
  visitorSalt: string;
}

const REQUIRED = [
  "SUPABASE_URL", "SUPABASE_SECRET_KEY", "DODO_ENVIRONMENT", "DODO_PRODUCT_ID", "DODO_API_KEY",
  "DODO_WEBHOOK_SECRET", "PUBLIC_ORIGIN", "VISITOR_SALT",
] as const;

/** Validates configuration once per request; a missing value is a deploy error, reported generically to clients. */
export function loadConfig(env: Env): Config {
  const missing = REQUIRED.filter((k) => !env[k] || String(env[k]).trim() === "");
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);
  if (env.DODO_ENVIRONMENT !== "test_mode" && env.DODO_ENVIRONMENT !== "live_mode") {
    throw new Error(`DODO_ENVIRONMENT must be "test_mode" or "live_mode"`);
  }
  const origin = new URL(env.PUBLIC_ORIGIN).origin;
  const min = Number(env.VISITOR_DISPLAY_MIN ?? "100");
  return {
    supabaseUrl: env.SUPABASE_URL.replace(/\/+$/, ""),
    supabaseKey: env.SUPABASE_SECRET_KEY,
    dodoBaseUrl: env.DODO_ENVIRONMENT === "live_mode" ? "https://live.dodopayments.com" : "https://test.dodopayments.com",
    dodoApiKey: env.DODO_API_KEY,
    dodoProductId: env.DODO_PRODUCT_ID,
    dodoWebhookSecret: env.DODO_WEBHOOK_SECRET,
    publicOrigin: origin,
    visitorDisplayMin: Number.isFinite(min) && min >= 0 ? min : 100,
    visitorSalt: env.VISITOR_SALT,
  };
}
