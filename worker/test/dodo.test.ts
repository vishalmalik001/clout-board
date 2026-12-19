import { describe, expect, it } from "vitest";
import { dodoClient, paidAmountMatches } from "../src/dodo";

describe("Dodo client", () => {
  it("creates a checkout fixed to USD with the currency switcher off", async () => {
    let sent: Record<string, unknown> = {};
    const fakeFetch = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ session_id: "cks_1", checkout_url: "https://test.checkout.dodopayments.com/s/1" }), { status: 200 });
    }) as unknown as typeof fetch;
    await dodoClient("https://test.dodopayments.com", "k", "pdt_x", fakeFetch).createCheckout({ amountCents: 500, orderId: "o1", returnUrl: "https://x/r" });
    expect(sent).toMatchObject({
      billing_currency: "USD",
      feature_flags: { allow_currency_selection: false },
      product_cart: [{ product_id: "pdt_x", quantity: 1, amount: 500 }],
      metadata: { order_id: "o1" },
    });
  });

  it("only accepts the exact pre-tax amount in USD", () => {
    const p = { payment_id: "p", status: "succeeded", total_amount: 590, tax: 90, currency: "USD", metadata: null };
    expect(paidAmountMatches(p, 500)).toBe(true);
    expect(paidAmountMatches({ ...p, currency: "INR", total_amount: 56681, tax: 8647 }, 500)).toBe(false);
  });
});
