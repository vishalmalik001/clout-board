import { api } from "../api";
import { ApiError, GENERIC_MESSAGES } from "../contracts";
import type { BidRequest, BidResponse, CheckoutRequest, ClaimRequest, ClaimResponse } from "../contracts";

/**
 * Claims and bids. In the demo they are applied at once by the mock; with the live API the visitor is sent to
 * the hosted Dodo Payments checkout, and the listing changes only after the payment is confirmed server-side.
 */
export type PurchaseResult<T> = { status: "applied"; result: T } | { status: "redirecting" };

async function goToCheckout(req: CheckoutRequest): Promise<{ status: "redirecting" }> {
  const { checkoutUrl } = await api.checkout!(req);
  window.location.assign(checkoutUrl);
  return { status: "redirecting" };
}

function unsupported(): never {
  throw new ApiError("INTERNAL_ERROR", GENERIC_MESSAGES.INTERNAL_ERROR);
}

export async function purchaseClaim(input: ClaimRequest): Promise<PurchaseResult<ClaimResponse>> {
  if (api.checkout) return goToCheckout({ kind: "claim", ...input });
  if (!api.createClaim) unsupported();
  return { status: "applied", result: await api.createClaim(input) };
}

export async function purchaseBid(input: BidRequest): Promise<PurchaseResult<BidResponse>> {
  if (api.checkout) return goToCheckout({ kind: "bid", ...input });
  if (!api.createBid) unsupported();
  return { status: "applied", result: await api.createBid(input) };
}
