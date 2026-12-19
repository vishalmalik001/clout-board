import { queries, DbError, type Db } from "./db";
import { paidAmountMatches, type DodoClient } from "./dodo";
import { verifyWebhook } from "./webhookSignature";

export interface WebhookResult { status: number; note: string }

interface Event { type?: string; data?: { payment_id?: string; metadata?: Record<string, string> | null; checkout_session_id?: string | null } }

/**
 * Dodo Payments webhook. Never trusts the payload for money: after verifying the signature it re-fetches the
 * payment from Dodo and credits only the amount stored on our own order. Safe to receive any number of times.
 * Returns 2xx when Dodo should stop retrying, 5xx when a retry may succeed.
 */
export async function handleDodoWebhook(
  db: Db, dodo: DodoClient, secret: string, headers: Headers, rawBody: string, now = new Date(),
): Promise<WebhookResult> {
  if (!(await verifyWebhook(secret, headers, rawBody, Math.floor(now.getTime() / 1000)))) {
    return { status: 401, note: "bad signature" };
  }
  let event: Event;
  try {
    event = JSON.parse(rawBody) as Event;
  } catch {
    return { status: 400, note: "bad json" };
  }
  const type = typeof event.type === "string" ? event.type : "unknown";
  await queries.recordWebhook(db, headers.get("webhook-id")!, type, event);

  const paymentId = event.data?.payment_id;
  if (!paymentId) return { status: 200, note: `ignored ${type}` };

  if (type === "payment.succeeded") {
    const payment = await dodo.getPayment(paymentId);
    if (payment.status !== "succeeded") return { status: 200, note: `payment not succeeded (${payment.status})` };
    const orderId = payment.metadata?.order_id
      ?? (payment.checkout_session_id ? await queries.findOrderBySession(db, payment.checkout_session_id) : null);
    if (!orderId) return { status: 200, note: "no matching order" };
    const order = await queries.getOrder(db, orderId);
    if (!order) return { status: 200, note: "unknown order" };
    if (order.status === "paid") return { status: 200, note: "already applied" };
    if (!paidAmountMatches(payment, Number(order.charge_cents))) {
      await queries.markOrder(db, orderId, "review", paymentId);
      return { status: 200, note: "amount mismatch: flagged for review" };
    }
    try {
      const r = await queries.applyPaidOrder(db, orderId, paymentId, Number(order.charge_cents), now.toISOString());
      return { status: 200, note: r.already_applied ? "already applied" : `credited ${r.listing_id}` };
    } catch (err) {
      if (err instanceof DbError && (err.code === "P0003" || err.code === "P0002")) {
        await queries.markOrder(db, orderId, "review", paymentId);
        return { status: 200, note: `flagged for review (${err.code})` };
      }
      throw err; // transient: let Dodo retry
    }
  }

  if (type === "payment.failed" || type === "payment.cancelled") {
    const orderId = event.data?.metadata?.order_id
      ?? (event.data?.checkout_session_id ? await queries.findOrderBySession(db, event.data.checkout_session_id) : null);
    if (orderId) await queries.markOrder(db, orderId, "failed", paymentId);
    return { status: 200, note: `marked failed` };
  }

  return { status: 200, note: `ignored ${type}` };
}
