import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { handleApi, type Deps } from "../src/app";
import type { Db } from "../src/db";
import { fakeDodo, resetDb, signedWebhook, testConfig, testDb } from "./helpers";

const ORIGIN = "https://cloutboard.test";
let db: Db, pg: PGlite, dodo: ReturnType<typeof fakeDodo>, deps: Deps;

beforeAll(async () => {
  ({ db, pg } = await testDb());
});

beforeEach(async () => {
  await resetDb(pg);
  dodo = fakeDodo();
  deps = { db, dodo: dodo.client, config: testConfig() };
});

const get = async (path: string) => (await handleApi(new Request(ORIGIN + path), deps)).json();
const post = (path: string, body: unknown, headers: Record<string, string> = { Origin: ORIGIN }) =>
  handleApi(new Request(ORIGIN + path, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } }), deps);

async function checkout(body: object) {
  const res = await post("/api/checkout", body);
  return { status: res.status, body: await res.json() };
}

/** Simulates Dodo: a successful payment plus its signed webhook. */
async function pay(orderIndex: number, opts: { total?: number; tax?: number; currency?: string; webhookId?: string } = {}) {
  const c = dodo.checkouts[orderIndex];
  const paymentId = `pay_${orderIndex}`;
  dodo.payments.set(paymentId, {
    payment_id: paymentId, status: "succeeded", total_amount: opts.total ?? c.amountCents, tax: opts.tax ?? 0,
    currency: opts.currency ?? "USD", metadata: { order_id: c.orderId },
  });
  const { headers, raw } = await signedWebhook(
    { business_id: "biz", type: "payment.succeeded", timestamp: new Date().toISOString(), data: { payload_type: "Payment", payment_id: paymentId } },
    { id: opts.webhookId },
  );
  const res = await handleApi(new Request(ORIGIN + "/api/webhooks/dodo", { method: "POST", headers, body: raw }), deps);
  return { status: res.status, body: await res.json(), orderId: c.orderId };
}

const total = async (id: string) => (await pg.query<{ c: number }>("select all_time_cents::int as c from listings where id = $1", [id])).rows[0]?.c;

describe("checkout → webhook → credited", () => {
  it("a new claim is charged in full and appears after payment", async () => {
    const r = await checkout({ kind: "claim", handle: "https://instagram.com/new.face", platform: "Instagram", category: "Tech", amount: 12, mode: "all" });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ chargedAmount: 12, checkoutUrl: expect.stringContaining("checkout") });
    expect(dodo.checkouts[0]).toMatchObject({ amountCents: 1200, returnUrl: `${ORIGIN}/checkout/return?order=${r.body.orderId}` });

    // Not on the board until paid
    expect((await get("/api/search?q=new.face")).creators).toHaveLength(0);
    expect(await get(`/api/orders/${r.body.orderId}`)).toEqual({ status: "pending", creatorId: null });

    const w = await pay(0);
    expect(w.status).toBe(200);
    expect(await get(`/api/orders/${r.body.orderId}`)).toEqual({ status: "paid", creatorId: "newface" });
    const board = (await get("/api/leaderboard?mode=today")).creators;
    expect(board.find((c: { id: string }) => c.id === "newface")).toMatchObject({ handle: "@new.face", todayBid: 12, allTimeBid: 12, value: 12, hoursAgo: 0 });
  });

  it("raising your own listing charges only the difference (today board)", async () => {
    // studiomira: $25 today, $705 all-time
    const r = await checkout({ kind: "claim", handle: "@studio.mira", platform: "Instagram", category: "Beauty", amount: 40, mode: "today" });
    expect(r.body.chargedAmount).toBe(15);
    await pay(0);
    expect(await total("studiomira")).toBe(72000);
  });

  it("outbidding charges amount minus the current value", async () => {
    const r = await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 40, mode: "all" }); // $35 all-time
    expect(r.body.chargedAmount).toBe(5);
    await pay(0);
    expect(await total("devdiaryraj")).toBe(4000);
  });

  it("webhook redeliveries and replays never double-credit", async () => {
    await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 50, mode: "all" });
    await pay(0, { webhookId: "msg_same" });
    await pay(0, { webhookId: "msg_same" });
    await pay(0, { webhookId: "msg_other" });
    expect(await total("devdiaryraj")).toBe(5000);
  });

  it("tax added on top is accepted; only the pre-tax amount is credited", async () => {
    await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 45, mode: "all" });
    const w = await pay(0, { total: 1180, tax: 180 });
    expect(w.body.note).toMatch(/credited/);
    expect(await total("devdiaryraj")).toBe(4500);
  });

  it("a wrong amount or currency is not credited and is flagged for review", async () => {
    await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 45, mode: "all" });
    const w = await pay(0, { total: 100 });
    expect(w.status).toBe(200);
    expect(await total("devdiaryraj")).toBe(3500);
    expect(await get(`/api/orders/${w.orderId}`)).toMatchObject({ status: "review" });

    await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 45, mode: "all" });
    await pay(1, { currency: "INR" });
    expect(await total("devdiaryraj")).toBe(3500);
  });

  it("an unsigned or forged webhook is rejected and changes nothing", async () => {
    await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 45, mode: "all" });
    const { headers, raw } = await signedWebhook({ type: "payment.succeeded", data: { payment_id: "pay_0" } }, { secret: "whsec_" + btoa("attacker-key-xxxxxxxxxxxxxxxx") });
    const res = await handleApi(new Request(ORIGIN + "/api/webhooks/dodo", { method: "POST", headers, body: raw }), deps);
    expect(res.status).toBe(401);
    expect(await total("devdiaryraj")).toBe(3500);
  });

  it("a failed payment marks the order failed", async () => {
    const r = await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 45, mode: "all" });
    const { headers, raw } = await signedWebhook({ type: "payment.failed", data: { payment_id: "pay_x", metadata: { order_id: r.body.orderId } } });
    await handleApi(new Request(ORIGIN + "/api/webhooks/dodo", { method: "POST", headers, body: raw }), deps);
    expect(await get(`/api/orders/${r.body.orderId}`)).toEqual({ status: "failed", creatorId: null });
  });
});

describe("checkout validation uses the same rules and messages as the demo", () => {
  const cases: [string, object, number, string][] = [
    ["invalid handle", { kind: "claim", handle: "not a handle", platform: "Instagram", category: "Tech", amount: 10, mode: "all" }, 422, "Enter a valid Instagram or YouTube handle, like @yourname."],
    ["claim below $5", { kind: "claim", handle: "@okname", platform: "Instagram", category: "Tech", amount: 4, mode: "all" }, 422, "The minimum claim is $5."],
    ["raise not above current (today)", { kind: "claim", handle: "@studio.mira", platform: "Instagram", category: "Beauty", amount: 25, mode: "today" }, 422, "Go above your current $25 today to move up."],
    ["raise not above current (all-time)", { kind: "claim", handle: "@studio.mira", platform: "Instagram", category: "Beauty", amount: 700, mode: "all" }, 422, "Go above your current $705 all-time to move up."],
    ["bid below current + $5", { kind: "bid", creatorId: "devdiaryraj", amount: 39, mode: "all" }, 422, "The minimum bid is $40."],
    ["unknown listing", { kind: "bid", creatorId: "nobody", amount: 50, mode: "all" }, 404, "That listing no longer exists."],
    ["fractional dollars", { kind: "bid", creatorId: "devdiaryraj", amount: 40.5, mode: "all" }, 400, "Amounts must be whole dollars."],
    ["over the maximum", { kind: "bid", creatorId: "devdiaryraj", amount: 10001, mode: "all" }, 400, "The maximum per payment is $10,000."],
    ["bad category", { kind: "claim", handle: "@okname", platform: "Instagram", category: "Crypto", amount: 10, mode: "all" }, 400, "Choose a category for your listing."],
    ["bad platform", { kind: "claim", handle: "@okname", platform: "TikTok", category: "Tech", amount: 10, mode: "all" }, 400, "Choose Instagram or YouTube."],
    ["bad mode", { kind: "bid", creatorId: "devdiaryraj", amount: 40, mode: "week" }, 400, "mode must be \"today\" or \"all\"."],
  ];
  for (const [name, body, status, message] of cases) {
    it(name, async () => {
      const r = await checkout(body);
      expect(r.status).toBe(status);
      expect(r.body.error.message).toBe(message);
      expect(dodo.checkouts).toHaveLength(0);
    });
  }

  it("rejects requests from other sites", async () => {
    const res = await post("/api/checkout", { kind: "bid", creatorId: "devdiaryraj", amount: 40, mode: "all" }, { Origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(dodo.checkouts).toHaveLength(0);
  });

  it("hidden (moderated) listings cannot be bought", async () => {
    await pg.query("update listings set hidden = true where id = 'devdiaryraj'");
    expect((await checkout({ kind: "bid", creatorId: "devdiaryraj", amount: 40, mode: "all" })).status).toBe(404);
    expect((await checkout({ kind: "claim", handle: "@devdiary.raj", platform: "Instagram", category: "Tech", amount: 99, mode: "all" })).status).toBe(409);
  });
});

describe("visitors and errors", () => {
  it("counts each visitor once per day and hides the figure below the minimum", async () => {
    const visit = (ip: string) => handleApi(new Request(ORIGIN + "/api/visit", { method: "POST", headers: { Origin: ORIGIN, "CF-Connecting-IP": ip, "User-Agent": "UA" } }), deps);
    for (const ip of ["1.1.1.1", "1.1.1.1", "2.2.2.2"]) expect((await visit(ip)).status).toBe(204);
    expect((await pg.query<{ n: number }>("select count(*)::int as n from daily_visitors")).rows[0].n).toBe(2);
    expect((await get("/api/stats")).stats.visitors).toBeNull();
    deps.config.visitorDisplayMin = 2;
    expect((await get("/api/stats")).stats.visitors).toBe(2);
    const stored = (await pg.query<{ visitor_hash: string }>("select visitor_hash from daily_visitors")).rows.map((r) => r.visitor_hash).join();
    expect(stored).not.toContain("1.1.1.1");
  });

  it("database failures return a generic message with no internal details", async () => {
    deps.db = { rpc: async () => { throw new Error('relation "listings" does not exist at 10.0.0.5'); } };
    const res = await handleApi(new Request(ORIGIN + "/api/leaderboard"), deps);
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toMatch(/relation|10\.0\.0\.5/);
    expect(JSON.parse(text)).toEqual({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } });
  });

  it("rate-limited clients get 429 and no checkout is created", async () => {
    deps.allow = async () => false;
    const res = await post("/api/checkout", { kind: "bid", creatorId: "devdiaryraj", amount: 40, mode: "all" });
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("RATE_LIMITED");
    expect(dodo.checkouts).toHaveLength(0);
  });

  it("unknown API routes return a 404 envelope", async () => {
    const res = await handleApi(new Request(ORIGIN + "/api/nope"), deps);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });
});
