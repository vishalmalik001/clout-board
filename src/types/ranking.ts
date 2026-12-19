import type { Creator, Category } from "./creator";

export type RankMode = "all" | "today";

export interface RankedCreator extends Creator {
  rank: number;
  /** The bid value used for the active RankMode (allTimeBid or todayBid). */
  value: number;
}

export interface CategoryStats {
  category: Category;
  claims: number;
  /** Hours since the most recent claim in this category; null when the category has no creators. */
  freshestHoursAgo: number | null;
  leader: Creator | null;
  items: Creator[];
}

export interface CreatorProfile {
  creator: Creator;
  allTimeRank: number;
  /** null when the creator has not claimed anything today. */
  todayRank: number | null;
  categoryRank: number;
}

/** Aggregate numbers. In the mock they are demo placeholders; from the API they are real. */
export interface LeaderboardStats {
  /** Unique visitors (summed per day). null = not shown (the API hides it below a minimum). */
  visitors: number | null;
  totalClaimed: number;
  creatorsListed: number;
}
