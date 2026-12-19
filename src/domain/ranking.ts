import type { Category, Creator, RankMode, RankedCreator } from "../types";

/**
 * Pure ranking rules. No storage, no React, no I/O: the same functions can be
 * reused by a future Worker / Durable Object, which is where the authoritative
 * ranking will live. In this demo they run in the browser on mock data.
 */

/** The amount a creator is ranked by on the given board. */
export function valueFor(creator: Creator, mode: RankMode): number {
  return mode === "today" ? creator.todayBid : creator.allTimeBid;
}

/**
 * Ranks creators on one board.
 * - Today lists only creators with a bid today; All-time lists everyone.
 * - Sorted by amount, highest first. `Array.prototype.sort` is stable, so equal
 *   amounts keep their input order (the earlier listing stays higher).
 * - Does not mutate its input.
 */
export function rankCreators(
  creators: readonly Creator[],
  mode: RankMode,
  category: Category | "All" = "All",
): RankedCreator[] {
  return creators
    .filter((c) => (category === "All" || c.category === category) && (mode === "all" || c.todayBid > 0))
    .sort((a, b) => valueFor(b, mode) - valueFor(a, mode))
    .map((c, i) => ({ ...c, rank: i + 1, value: valueFor(c, mode) }));
}
