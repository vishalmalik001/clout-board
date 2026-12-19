import type { CheckoutRequest, CheckoutResponse, OrderStatusResponse } from "../../src/contracts";
import { ApiError } from "../../src/contracts/errors";
import { chargeForBid, chargeForClaimOnExisting, validateClaimInput } from "../../src/domain/bidding";
import { isCategory } from "../../src/domain/categories";
import type { Creator, RankMode } from "../../src/types";
import { queries, type Db, type ListingStateRow } from "./db";
import type { DodoClient } from "./dodo";
import { badRequest } from "./http";

/** Largest single payment we accept, in whole dollars (a fat-finger / fraud guard). */
export const MAX_PAYMENT_DOLLARS = 10_000;

const ID_RE = /^[a-z0-9-]{1,100}$/;

function asMode(v: unknown): RankMode {
  if (v === "today" || v === "all") return v;
  throw badRequest("mode must be \"today\" or \"all\".");
}

function asAmount(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw badRequest("Enter an amount in dollars.");
  if (!Number.isInteger(v)) throw badRequest("Amounts must be whole dollars.");
  if (v > MAX_PAYMENT_DOLLARS) throw badRequest(`The maximum per payment is $${MAX_PAYMENT_DOLLARS.toLocaleString("en-US")}.`);
  return v;
}

/** Strictly validates untrusted input. Unknown fields are ignored; wrong types are rejected. */
export function parseCheckout(body: unknown): CheckoutRequest {
  if (typeof body !== "object" || body === null) throw badRequest("Invalid request.");
  const b = body as Record<string, unknown>;
  const mode = asMode(b.mode);
  const amount = asAmount(b.amount);
  if (b.kind === "claim") {
    if (typeof b.handle !== "string" || b.handle.length > 200) throw new ApiError("INVALID_HANDLE", "Enter a valid Instagram or YouTube handle, like @yourname.");
    if (b.platform !== "Instagram" && b.platform !== "YouTube") throw badRequest("Choose Instagram or YouTube.");
    if (typeof b.category !== "string" || !isCategory(b.category)) throw badRequest("Choose a category for your listing.");
    return { kind: "claim", handle: b.handle, platform: b.platform, category: b.category, amount, mode };
  }
  if (b.kind === "bid") {
    if (typeof b.creatorId !== "string" || !ID_RE.test(b.creatorId)) throw new ApiError("NOT_FOUND", "That listing no longer exists.", 404);
    return { kind: "bid", creatorId: b.creatorId, amount, mode };
  }
  throw badRequest("Invalid request.");
}

/** Shapes the stored totals as a Creator so the shared domain rules (src/domain/bidding.ts) can price the change. */
function asCreator(s: ListingStateRow): Creator {
  return {
    id: s.id, handle: s.handle, platform: "Instagram", category: "Tech", description: "", audience: 0, clicks: 0, hoursAgo: 0,
    allTimeBid: Number(s.all_time_cents) / 100,
    todayBid: Number(s.today_cents) / 100,
  };
}

/** Prices the request against the current authoritative totals. Throws the same errors, with the same messages, as the mock. */
export async function quote(db: Db, req: CheckoutRequest): Promise<{ chargeDollars: number; handle: string | null }> {
  if (req.kind === "claim") {
    const handle = validateClaimInput(req.handle, req.amount);
    const existing = await queries.listingByHandle(db, handle, req.platform);
    if (existing?.hidden) throw new ApiError("CONFLICT", "This listing isn't available.", 409);
    const chargeDollars = existing ? chargeForClaimOnExisting(asCreator(existing), req.amount, req.mode) : req.amount;
    return { chargeDollars, handle };
  }
  const target = await queries.listingById(db, req.creatorId);
  if (!target || target.hidden) throw new ApiError("NOT_FOUND", "That listing no longer exists.", 404);
  return { chargeDollars: chargeForBid(asCreator(target), req.amount, req.mode), handle: null };
}

export async function createCheckout(db: Db, dodo: DodoClient, publicOrigin: string, req: CheckoutRequest): Promise<CheckoutResponse> {
  const { chargeDollars, handle } = await quote(db, req);
  const orderId = await queries.createOrder(db, {
    kind: req.kind,
    mode: req.mode,
    handle: req.kind === "claim" ? handle : null,
    platform: req.kind === "claim" ? req.platform : null,
    category: req.kind === "claim" ? req.category : null,
    target: req.kind === "bid" ? req.creatorId : null,
    requestedCents: req.amount * 100,
    chargeCents: chargeDollars * 100,
  });
  const returnUrl = `${publicOrigin}/checkout/return?order=${encodeURIComponent(orderId)}`;
  const session = await dodo.createCheckout({ amountCents: chargeDollars * 100, orderId, returnUrl });
  await queries.setOrderCheckout(db, orderId, session.sessionId);
  return { orderId, checkoutUrl: session.checkoutUrl, chargedAmount: chargeDollars };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getOrderStatus(db: Db, orderId: string): Promise<OrderStatusResponse> {
  if (!UUID_RE.test(orderId)) throw new ApiError("NOT_FOUND", "We couldn't find that order.", 404);
  const o = await queries.getOrder(db, orderId);
  if (!o) throw new ApiError("NOT_FOUND", "We couldn't find that order.", 404);
  return { status: o.status, creatorId: o.credited_listing_id };
}
