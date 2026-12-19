import { DEFAULT_API_BASE } from "./contracts";

/**
 * Public, build-time configuration, validated once at startup.
 *
 * Only VITE_* variables are read, and Vite copies those into the browser bundle,
 * so they are PUBLIC. Never put secrets, tokens, OAuth credentials, payment keys
 * or database credentials in them. Server-side secrets belong in Worker bindings /
 * Cloudflare secrets (see SECURITY.md).
 *
 *   VITE_API_MODE  "mock" (default) | "http"
 *   VITE_API_BASE  API path prefix for http mode, same-origin, default "/api"
 *   VITE_PAYMENTS  "test" (default) | "live": what the UI tells visitors about payments in http mode
 */

export type ApiMode = "mock" | "http";

export type PaymentsMode = "test" | "live";

export interface AppConfig {
  apiMode: ApiMode;
  apiBase: string;
  /** Only meaningful in http mode: "test" while Dodo Payments is in test mode, "live" once real money is charged. */
  payments: PaymentsMode;
}

export function parseConfig(env: Record<string, string | undefined>): AppConfig {
  const rawMode = env.VITE_API_MODE?.trim() || "mock";
  if (rawMode !== "mock" && rawMode !== "http") {
    throw new Error(`Invalid VITE_API_MODE "${rawMode}". Use "mock" or "http".`);
  }
  const rawBase = env.VITE_API_BASE?.trim() || DEFAULT_API_BASE;
  // Same-origin path only: no absolute URLs, no protocol-relative URLs.
  if (!rawBase.startsWith("/") || rawBase.startsWith("//")) {
    throw new Error(`Invalid VITE_API_BASE "${rawBase}". It must be a same-origin path such as "/api".`);
  }
  const rawPayments = env.VITE_PAYMENTS?.trim() || "test";
  if (rawPayments !== "test" && rawPayments !== "live") {
    throw new Error(`Invalid VITE_PAYMENTS "${rawPayments}". Use "test" or "live".`);
  }
  return { apiMode: rawMode, apiBase: rawBase.replace(/\/+$/, ""), payments: rawPayments };
}

export const config: AppConfig = parseConfig((import.meta.env ?? {}) as Record<string, string | undefined>);
