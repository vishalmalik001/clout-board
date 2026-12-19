import { config } from "./config";

/**
 * What the visitor is looking at:
 * - demo: in-browser mock data, nothing is charged (local development)
 * - test: the real API with Dodo Payments in test mode (test cards only, no real money)
 * - live: real payments
 */
export type SiteMode = "demo" | "test" | "live";

export const SITE_MODE: SiteMode = config.apiMode === "mock" ? "demo" : config.payments === "live" ? "live" : "test";
export const IS_DEMO = SITE_MODE === "demo";

/** Short notice shown in the header and menus; null when payments are real. */
export const MODE_NOTICE: { label: string; text: string } | null =
  SITE_MODE === "demo"
    ? { label: "Demo mode", text: "Demo build: no real payments are processed." }
    : SITE_MODE === "test"
      ? { label: "Test mode", text: "Test mode: payments use test cards and no real money is charged." }
      : null;
