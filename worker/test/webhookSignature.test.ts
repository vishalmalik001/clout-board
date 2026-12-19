import { describe, expect, it } from "vitest";
import { sign, verifyWebhook } from "../src/webhookSignature";
import { WEBHOOK_SECRET } from "./helpers";

const now = 1_800_000_000;
async function headersFor(body: string, o: { id?: string; ts?: number; secret?: string; extra?: string } = {}) {
  const id = o.id ?? "msg_1";
  const ts = String(o.ts ?? now);
  const sig = await sign(o.secret ?? WEBHOOK_SECRET, id, ts, body);
  return new Headers({ "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": [o.extra, `v1,${sig}`].filter(Boolean).join(" ") });
}

describe("Standard Webhooks verification", () => {
  it("accepts a correctly signed payload", async () => {
    expect(await verifyWebhook(WEBHOOK_SECRET, await headersFor("{}"), "{}", now)).toBe(true);
  });
  it("accepts when any one of several signatures matches", async () => {
    expect(await verifyWebhook(WEBHOOK_SECRET, await headersFor("{}", { extra: "v1,AAAA" }), "{}", now)).toBe(true);
  });
  it("rejects a tampered body", async () => {
    expect(await verifyWebhook(WEBHOOK_SECRET, await headersFor('{"a":1}'), '{"a":2}', now)).toBe(false);
  });
  it("rejects a different secret", async () => {
    const h = await headersFor("{}", { secret: "whsec_" + btoa("another-key-xxxxxxxxxxxxxxxx") });
    expect(await verifyWebhook(WEBHOOK_SECRET, h, "{}", now)).toBe(false);
  });
  it("rejects timestamps more than 5 minutes away (replay)", async () => {
    expect(await verifyWebhook(WEBHOOK_SECRET, await headersFor("{}", { ts: now - 301 }), "{}", now)).toBe(false);
    expect(await verifyWebhook(WEBHOOK_SECRET, await headersFor("{}", { ts: now + 301 }), "{}", now)).toBe(false);
  });
  it("rejects missing headers and non-v1 schemes", async () => {
    expect(await verifyWebhook(WEBHOOK_SECRET, new Headers(), "{}", now)).toBe(false);
    const h = await headersFor("{}");
    h.set("webhook-signature", h.get("webhook-signature")!.replace("v1,", "v2,"));
    expect(await verifyWebhook(WEBHOOK_SECRET, h, "{}", now)).toBe(false);
  });
});
