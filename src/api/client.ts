import type { ActivityEntry, Category, CategoryStats, CreatorProfile, LeaderboardStats, RankMode, RankedCreator } from "../types";
import type { BidRequest, BidResponse, ClaimRequest, ClaimResponse } from "../contracts";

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
  createClaim(input: ClaimRequest): Promise<ClaimResponse>;
  createBid(input: BidRequest): Promise<BidResponse>;
  getCategoryStats(): Promise<CategoryStats[]>;
  getActivity(limit?: number): Promise<ActivityEntry[]>;
  getStats(): Promise<LeaderboardStats>;
  /** Demo-only. Present on the mock client, absent on the HTTP client. */
  resetDemoData?(): Promise<void>;
}
