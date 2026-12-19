import { ApiError } from "../contracts/errors";
import type { Creator, Platform, RankMode } from "../types";
import { normalizeHandle } from "./handle";
import { MIN_BID, MIN_OUTBID_INCREMENT } from "./rules";
import { valueFor } from "./ranking";

/**
 * Pure claim/bid rules. Each function either returns a value or throws an
 * ApiError carrying a stable error code, so the mock client today and a Worker
 * later report the same failures the same way.
 *
 * These checks are NOT authoritative while they run in the browser. Production
 * must run them server-side, inside a serialized (per-leaderboard) mutation.
 */

/** Validates untrusted claim input and returns the normalized handle. */
export function validateClaimInput(rawHandle: string, amount: number): string {
  const handle = normalizeHandle(rawHandle);
  if (!handle) throw new ApiError("INVALID_HANDLE", "Enter a valid Instagram or YouTube handle, like @yourname.");
  if (!Number.isFinite(amount) || amount < MIN_BID) {
    throw new ApiError("AMOUNT_TOO_LOW", `The minimum claim is $${MIN_BID}.`);
  }
  return handle;
}

/** Amount charged to raise an existing listing to `amount` on the given board. */
export function chargeForClaimOnExisting(existing: Creator, amount: number, mode: RankMode): number {
  const baseline = valueFor(existing, mode);
  if (amount <= baseline) {
    throw new ApiError(
      "BID_TOO_LOW",
      `Go above your current $${baseline} ${mode === "today" ? "today" : "all-time"} to move up.`,
    );
  }
  return amount - baseline;
}

/** Amount charged to outbid `target` with `amount` on the given board. */
export function chargeForBid(target: Creator, amount: number, mode: RankMode): number {
  const baseline = valueFor(target, mode);
  const minimum = baseline + MIN_OUTBID_INCREMENT;
  if (!Number.isFinite(amount) || amount < minimum) {
    throw new ApiError("BID_TOO_LOW", `The minimum bid is $${minimum}.`);
  }
  return amount - baseline;
}

/** Slug id for a new listing; adds a platform suffix when the slug is already taken. */
export function newListingId(handle: string, platform: Platform, existingIds: readonly string[]): string {
  const slug =
    handle.replace(/^@/, "").replace(/[^a-z0-9]/gi, "").toLowerCase() || `creator${existingIds.length + 1}`;
  return existingIds.includes(slug) ? `${slug}-${platform.toLowerCase()}` : slug;
}
