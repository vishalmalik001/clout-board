import type { ActivityEntry, Category, CategoryStats, CreatorProfile, LeaderboardStats, RankMode, RankedCreator } from "../types";
import type { BidRequest, BidResponse, CheckoutRequest, CheckoutResponse, ClaimRequest, ClaimResponse, OrderStatusResponse } from "../contracts";

/**
 * The only surface the UI uses to read or change data. Hooks and components
 * depend on this interface, never on how it is implemented (in-browser mock
 * today, HTTP to a Worker later).
 *
 * Failures reject with an ApiError (see contracts/errors.ts).
 */
export interface ApiClient {
  getLeaderboard(mode: RankMode, category?: Category | "All"): Promise<RankedCreator[]>;
  /** Resolves null when no creator matches (HTTP: a 404). */
  getCreator(idOrHandle: string): Promise<CreatorProfile | null>;
  searchCreators(query: string): Promise<RankedCreator[]>;
  /** Demo (mock) only: applies a claim instantly. The live API takes payment first (see checkout). */
  createClaim?(input: ClaimRequest): Promise<ClaimResponse>;
  /** Demo (mock) only: applies a bid instantly. */
  createBid?(input: BidRequest): Promise<BidResponse>;
  /** Live API only: validates and prices a claim or bid, then returns a hosted checkout URL. */
  checkout?(input: CheckoutRequest): Promise<CheckoutResponse>;
  /** Live API only: the state of an order after checkout. */
  getOrder?(orderId: string): Promise<OrderStatusResponse>;
  /** Live API only: counts this visitor (once per day server-side). */
  recordVisit?(): Promise<void>;
  getCategoryStats(): Promise<CategoryStats[]>;
  getActivity(limit?: number): Promise<ActivityEntry[]>;
  getStats(): Promise<LeaderboardStats>;
  /** Demo-only. Present on the mock client, absent on the HTTP client. */
  resetDemoData?(): Promise<void>;
}
