/** Minimal Dodo Payments client (REST). Amounts are in cents. */
export interface DodoPayment {
  payment_id: string;
  status: string | null; // "succeeded" when paid
  total_amount: number; // charged to the customer, including tax
  tax: number | null;
  currency: string;
  metadata: Record<string, string> | null;
  checkout_session_id?: string | null;
}

export interface DodoClient {
  createCheckout(input: { amountCents: number; orderId: string; returnUrl: string }): Promise<{ sessionId: string; checkoutUrl: string }>;
  getPayment(paymentId: string): Promise<DodoPayment>;
}

export function dodoClient(baseUrl: string, apiKey: string, productId: string, fetchFn: typeof fetch = fetch): DodoClient {
  const headers = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" };
  return {
    async createCheckout({ amountCents, orderId, returnUrl }) {
      const res = await fetchFn(`${baseUrl}/checkouts`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          product_cart: [{ product_id: productId, quantity: 1, amount: amountCents }],
          // Bids are priced and credited in USD: fix the currency and hide the switcher, so the paid amount
          // can be matched exactly against the order (see paidAmountMatches).
          billing_currency: "USD",
          feature_flags: { allow_currency_selection: false },
          return_url: returnUrl,
          metadata: { order_id: orderId },
        }),
      });
      if (!res.ok) throw new Error(`Dodo checkout failed: HTTP ${res.status}`);
      const body = (await res.json()) as { session_id?: string; checkout_url?: string };
      if (!body.session_id || !body.checkout_url) throw new Error("Dodo checkout response missing fields");
      return { sessionId: body.session_id, checkoutUrl: body.checkout_url };
    },
    async getPayment(paymentId) {
      const res = await fetchFn(`${baseUrl}/payments/${encodeURIComponent(paymentId)}`, { headers });
      if (!res.ok) throw new Error(`Dodo get payment failed: HTTP ${res.status}`);
      return (await res.json()) as DodoPayment;
    },
  };
}

/** True when the customer paid exactly the order amount, before any tax Dodo added (tax may be inclusive or added on top). */
export function paidAmountMatches(p: DodoPayment, chargeCents: number): boolean {
  if (p.currency !== "USD") return false;
  return p.total_amount === chargeCents || p.total_amount - (p.tax ?? 0) === chargeCents;
}
