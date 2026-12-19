import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DbError, type Db } from "../src/db";
import type { DodoClient, DodoPayment } from "../src/dodo";
import type { Config } from "../src/env";
import { sign } from "../src/webhookSignature";

const ROOT = join(__dirname, "..", "..");

/** Functions that return rows (PostgREST returns them as a JSON array of objects). */
const TABLE_FNS = new Set(["ranked_listings", "listing_state", "get_order", "apply_paid_order", "site_stats", "recent_activity"]);

/** A fresh in-process Postgres with the real migrations applied, behind the same Db interface the Worker uses. */
export async function testDb(opts: { seed?: boolean } = {}): Promise<{ db: Db; pg: PGlite }> {
  const pg = new PGlite();
  await pg.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;");
  const dir = join(ROOT, "supabase", "migrations");
  for (const f of readdirSync(dir).sort()) await pg.exec(readFileSync(join(dir, f), "utf8"));
  if (opts.seed) await pg.exec(readFileSync(join(ROOT, "supabase", "seed.sql"), "utf8"));

  const norm = (v: unknown): unknown => (v instanceof Date ? v.toISOString() : typeof v === "bigint" ? Number(v) : v);
  const db: Db = {
    async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
      const names = Object.keys(args);
      const params = names.map((n) => {
        const v = args[n];
        return v !== null && typeof v === "object" ? JSON.stringify(v) : v;
      });
      const call = `public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")})`;
      try {
        if (TABLE_FNS.has(fn)) {
          const r = await pg.query<Record<string, unknown>>(`select * from ${call}`, params);
          return r.rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, norm(v)]))) as T;
        }
        const r = await pg.query<{ v: unknown }>(`select ${call} as v`, params);
        return norm(r.rows[0]?.v ?? null) as T;
      } catch (err) {
        const e = err as { code?: string; message?: string };
        throw new DbError(e.code ?? "XX000", e.message ?? "db error");
      }
    },
  };
  return { db, pg };
}

/** Empties every table and reloads the demo seed, so tests can share one database. */
export async function resetDb(pg: PGlite): Promise<void> {
  await pg.exec("truncate credits, orders, daily_totals, webhook_events, daily_visitors, listings restart identity cascade;");
  await pg.exec(readFileSync(join(ROOT, "supabase", "seed.sql"), "utf8"));
}

export const WEBHOOK_SECRET = "whsec_" + btoa("test-signing-key-0123456789abcdef");

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    supabaseUrl: "http://supabase.test", supabaseKey: "sb_secret_test", dodoBaseUrl: "https://test.dodopayments.com",
    dodoApiKey: "test", dodoProductId: "pdt_test", dodoWebhookSecret: WEBHOOK_SECRET,
    publicOrigin: "https://cloutboard.test", visitorDisplayMin: 100, visitorSalt: "salt", ...overrides,
  };
}

/** Fake Dodo: records checkouts; payments are set up by the test. */
export function fakeDodo() {
  const checkouts: { amountCents: number; orderId: string; returnUrl: string }[] = [];
  const payments = new Map<string, DodoPayment>();
  const client: DodoClient = {
    async createCheckout(input) {
      checkouts.push(input);
      return { sessionId: `cks_${checkouts.length}`, checkoutUrl: `https://test.checkout.dodopayments.com/s/${checkouts.length}` };
    },
    async getPayment(id) {
      const p = payments.get(id);
      if (!p) throw new Error("no such payment");
      return p;
    },
  };
  return { client, checkouts, payments };
}

export async function signedWebhook(body: object, opts: { id?: string; secret?: string; ts?: number } = {}): Promise<{ headers: Headers; raw: string }> {
  const raw = JSON.stringify(body);
  const id = opts.id ?? `msg_${Math.random().toString(36).slice(2)}`;
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const sig = await sign(opts.secret ?? WEBHOOK_SECRET, id, ts, raw);
  return { headers: new Headers({ "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}`, "Content-Type": "application/json" }), raw };
}
