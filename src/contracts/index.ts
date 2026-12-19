/**
 * API contracts: the request/response shapes exchanged between the frontend and
 * the (future) Cloudflare Worker. Framework-free and importable from both sides.
 *
 * STATUS: the mock client (src/api/mock) returns these shapes and the opt-in HTTP
 * client (src/api/http) expects them. No server implements these endpoints yet;
 * see API.md for which contracts are implemented and which are only planned.
 */
import type {
  ActivityEntry,
  Category,
  CategoryStats,
  Creator,
  CreatorProfile,
  LeaderboardStats,
  Platform,
  RankMode,
  RankedCreator,
} from "../types";

export * from "./errors";

/** Same-origin API prefix. The frontend and the Worker are served from one origin. */
export const DEFAULT_API_BASE = "/api";

/** Paths are relative to the API base (e.g. "/api"). */
export const ENDPOINTS = {
  leaderboard: "/leaderboard",
  creator: (idOrHandle: string) => `/creators/${encodeURIComponent(idOrHandle)}`,
  search: "/search",
  claims: "/claims",
  bids: "/bids",
  categories: "/categories",
  activity: "/activity",
  stats: "/stats",
} as const;

// ---- Public reads (GET) ------------------------------------------------------

/** GET /leaderboard?mode=today|all&category=Gaming */
export interface LeaderboardResponse {
  creators: RankedCreator[];
}
/** GET /creators/:idOrHandle */
export interface CreatorProfileResponse {
  profile: CreatorProfile;
}
/** GET /search?q=... */
export interface SearchResponse {
  creators: RankedCreator[];
}
/** GET /categories */
export interface CategoriesResponse {
  categories: CategoryStats[];
}
/** GET /activity?limit=5 */
export interface ActivityResponse {
  activity: ActivityEntry[];
}
/** GET /stats */
export interface StatsResponse {
  stats: LeaderboardStats;
}

// ---- Mutations (POST) --------------------------------------------------------

/** POST /claims: create a listing, or raise an existing one. */
export interface ClaimRequest {
  handle: string;
  platform: Platform;
  category: Category;
  amount: number;
  /** The board the user was looking at; decides which total `amount` is compared with. */
  mode: RankMode;
}
export interface ClaimResponse {
  creator: Creator;
  chargedAmount: number;
  created: boolean;
}

/** POST /bids: raise an existing listing. */
export interface BidRequest {
  creatorId: string;
  amount: number;
  mode: RankMode;
}
export interface BidResponse {
  creator: Creator;
}
