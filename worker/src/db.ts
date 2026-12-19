/**
 * Database access. Every call is a Postgres function (see supabase/migrations), invoked through
 * Supabase's PostgREST RPC endpoint with the secret key. Tests implement the same interface against PGlite.
 */
export interface RankedRow {
  id: string; handle: string; platform: string; category: string; description: string; audience: number;
  all_time_cents: number; today_cents: number; value_cents: number; rank: number;
  last_credit_at: string | null; listing_seq: number;
}
export interface ListingStateRow { id: string; handle: string; hidden: boolean; all_time_cents: number; today_cents: number }
export interface OrderRow { id: string; status: "pending" | "paid" | "failed" | "review"; charge_cents: number; credited_listing_id: string | null }
export interface ActivityRow { id: string; handle: string; kind: "claimed-top" | "moved" | "entered"; rank: number; all_time_cents: number; last_credit_at: string }
export interface StatsRow { visitors_total: number; visitors_today: number; total_claimed_cents: number; listings_count: number }

export interface Db {
  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T>;
}

/** Postgres error codes our functions raise on purpose (see apply_paid_order). */
export class DbError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export function postgrestDb(supabaseUrl: string, key: string, fetchFn: typeof fetch = fetch): Db {
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys use only `apikey`.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;

  return {
    async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
      const res = await fetchFn(`${supabaseUrl}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(args) });
      const text = await res.text();
      const body = text ? JSON.parse(text) : null;
      if (!res.ok) {
        const code = typeof body?.code === "string" ? body.code : `HTTP_${res.status}`;
        throw new DbError(code, typeof body?.message === "string" ? body.message : `rpc ${fn} failed`);
      }
      return body as T;
    },
  };
}

// Typed helpers -----------------------------------------------------------------------------------------------

export const queries = {
  ranked: (db: Db, mode: "today" | "all", category: string | null = null) =>
    db.rpc<RankedRow[]>("ranked_listings", { p_mode: mode, p_category: category }),
  listingById: async (db: Db, id: string) =>
    (await db.rpc<ListingStateRow[]>("listing_state", { p_id: id, p_handle: null, p_platform: null }))[0] ?? null,
  listingByHandle: async (db: Db, handle: string, platform: string) =>
    (await db.rpc<ListingStateRow[]>("listing_state", { p_id: null, p_handle: handle, p_platform: platform }))[0] ?? null,
  createOrder: (db: Db, o: { kind: string; mode: string; handle: string | null; platform: string | null; category: string | null; target: string | null; requestedCents: number; chargeCents: number }) =>
    db.rpc<string>("create_order", {
      p_kind: o.kind, p_mode: o.mode, p_handle: o.handle, p_platform: o.platform, p_category: o.category,
      p_target: o.target, p_requested_cents: o.requestedCents, p_charge_cents: o.chargeCents,
    }),
  setOrderCheckout: (db: Db, orderId: string, sessionId: string) =>
    db.rpc<null>("set_order_checkout", { p_order_id: orderId, p_session_id: sessionId }),
  getOrder: async (db: Db, orderId: string) => (await db.rpc<OrderRow[]>("get_order", { p_order_id: orderId }))[0] ?? null,
  findOrderBySession: (db: Db, sessionId: string) => db.rpc<string | null>("find_order_by_session", { p_session_id: sessionId }),
  markOrder: (db: Db, orderId: string, status: "failed" | "review", paymentId: string | null = null) =>
    db.rpc<null>("mark_order", { p_order_id: orderId, p_status: status, p_payment_id: paymentId }),
  applyPaidOrder: async (db: Db, orderId: string, paymentId: string, amountCents: number, paidAt: string) =>
    (await db.rpc<{ listing_id: string; created: boolean; already_applied: boolean }[]>("apply_paid_order", {
      p_order_id: orderId, p_payment_id: paymentId, p_amount_cents: amountCents, p_paid_at: paidAt,
    }))[0],
  recordWebhook: (db: Db, id: string, type: string, payload: unknown) =>
    db.rpc<boolean>("record_webhook", { p_webhook_id: id, p_type: type, p_payload: payload }),
  recordVisit: (db: Db, hash: string) => db.rpc<null>("record_visit", { p_hash: hash }),
  stats: async (db: Db) => (await db.rpc<StatsRow[]>("site_stats", {}))[0],
  activity: (db: Db, limit: number) => db.rpc<ActivityRow[]>("recent_activity", { p_limit: limit }),
};
