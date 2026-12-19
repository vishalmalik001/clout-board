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

/** Demo-only aggregate numbers. Every field is an explicit placeholder. */
export interface LeaderboardStats {
  visitors: number;
  totalClaimed: number;
  creatorsListed: number;
}
