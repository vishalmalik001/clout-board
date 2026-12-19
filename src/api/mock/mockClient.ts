import type {
  ActivityEntry,
  Category,
  CategoryStats,
  Creator,
  CreatorProfile,
  LeaderboardStats,
  RankMode,
  RankedCreator,
} from "../../types";
import type { BidRequest, BidResponse, ClaimRequest, ClaimResponse } from "../../contracts";
import { ApiError } from "../../contracts";
import type { ApiClient } from "../client";
import { CATEGORIES } from "../../domain/categories";
import { chargeForBid, chargeForClaimOnExisting, newListingId, validateClaimInput } from "../../domain/bidding";
import { rankCreators } from "../../domain/ranking";
import { SEED_CREATORS } from "./seed";
import { loadFromStorage, saveToStorage } from "./storage";

/**
 * MOCK API CLIENT (the active implementation unless VITE_API_MODE=http)
 * ---------------------------------------------------------------------
 * Local state, persisted to localStorage, wrapped in Promises so callers use the
 * same async contract a Cloudflare Worker API will expose later. Nothing here is
 * authoritative: the browser can be edited by its user, so in production every
 * check (amounts, eligibility, ownership, ranking) must be enforced server-side.
 * No network requests are made and no delays or activity are invented.
 */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isCreatorList(value: unknown): value is Creator[] {
  return (
    Array.isArray(value) &&
    value.every(
      (c) =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as Creator).id === "string" &&
        typeof (c as Creator).audience === "number" &&
        typeof (c as Creator).allTimeBid === "number",
    )
  );
}

// Always work on a copy of the seed so "reset" can truly restore it.
let store: Creator[] = (() => {
  const loaded = loadFromStorage();
  return isCreatorList(loaded) ? loaded : clone(SEED_CREATORS);
})();

function persist(): void {
  saveToStorage(store);
}

function ranked(mode: RankMode, category: Category | "All" = "All"): RankedCreator[] {
  return rankCreators(store, mode, category);
}

/** Keeps the async contract without inventing visible delay. */
function resolve<T>(value: T): Promise<T> {
  return Promise.resolve(value);
}

function charge(creator: Creator, amount: number): void {
  creator.allTimeBid += amount;
  creator.todayBid += amount;
  creator.hoursAgo = 0;
  persist();
}

function findCreator(idOrHandle: string): Creator | undefined {
  const needle = idOrHandle.toLowerCase();
  return store.find((c) => c.id.toLowerCase() === needle || c.handle.toLowerCase() === needle);
}

/** Static placeholder for the visitor figure; the rest is derived from mock data. */
const DEMO_VISITORS = 6171;

export const mockClient: ApiClient = {
  async getLeaderboard(mode, category = "All") {
    return resolve(ranked(mode, category));
  },

  async getCreator(idOrHandle): Promise<CreatorProfile | null> {
    const found = findCreator(idOrHandle);
    if (!found) return resolve(null);
    const allTimeRank = ranked("all").findIndex((c) => c.id === found.id) + 1;
    const todayIndex = ranked("today").findIndex((c) => c.id === found.id);
    const categoryRank = ranked("all", found.category).findIndex((c) => c.id === found.id) + 1;
    return resolve({
      creator: { ...found },
      allTimeRank,
      todayRank: todayIndex === -1 ? null : todayIndex + 1,
      categoryRank,
    });
  },

  async searchCreators(query) {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    const all = ranked("all");
    if (!q) return resolve(all.slice(0, 8));
    const hits = all.filter((c) =>
      `${c.handle} ${c.description} ${c.category} ${c.platform}`.toLowerCase().includes(q),
    );
    return resolve(hits.slice(0, 20));
  },

  /** Creates a listing, or raises an existing one. Demo-only validation. */
  async createClaim(input: ClaimRequest): Promise<ClaimResponse> {
    const handle = validateClaimInput(input.handle, input.amount);

    const existing = store.find(
      (c) => c.handle.toLowerCase() === handle.toLowerCase() && c.platform === input.platform,
    );

    if (existing) {
      const charged = chargeForClaimOnExisting(existing, input.amount, input.mode);
      charge(existing, charged);
      return resolve({ creator: { ...existing }, chargedAmount: charged, created: false });
    }

    const created: Creator = {
      id: newListingId(
        handle,
        input.platform,
        store.map((c) => c.id),
      ),
      handle,
      platform: input.platform,
      category: input.category,
      description: "New to the board.",
      audience: 0,
      allTimeBid: input.amount,
      todayBid: input.amount,
      clicks: 0,
      hoursAgo: 0,
    };
    store.push(created);
    persist();
    return resolve({ creator: { ...created }, chargedAmount: input.amount, created: true });
  },

  async createBid(input: BidRequest): Promise<BidResponse> {
    const target = store.find((c) => c.id === input.creatorId);
    if (!target) throw new ApiError("NOT_FOUND", "That listing no longer exists.");
    charge(target, chargeForBid(target, input.amount, input.mode));
    return resolve({ creator: { ...target } });
  },

  async getCategoryStats(): Promise<CategoryStats[]> {
    return resolve(
      CATEGORIES.map((category) => {
        const items = ranked("all", category).map((c): Creator => {
          const { rank: _rank, value: _value, ...creator } = c;
          void _rank;
          void _value;
          return creator;
        });
        // null (not Infinity) when empty: Infinity does not survive JSON, so the contract uses null.
        const freshestHoursAgo = items.length ? Math.min(...items.map((c) => c.hoursAgo)) : null;
        return { category, claims: items.length, freshestHoursAgo, leader: items[0] ?? null, items };
      }),
    );
  },

  /** Deterministic: most recent first, ties broken by bid, no randomness. */
  async getActivity(limit = 5): Promise<ActivityEntry[]> {
    const rankById = new Map(ranked("all").map((c) => [c.id, c.rank]));
    const entries = [...store]
      .sort((a, b) => a.hoursAgo - b.hoursAgo || b.allTimeBid - a.allTimeBid)
      .slice(0, limit)
      .map((c): ActivityEntry => {
        const rank = rankById.get(c.id) ?? 0;
        return {
          creatorId: c.id,
          handle: c.handle,
          kind: rank === 1 ? "claimed-top" : c.clicks === 0 ? "entered" : "moved",
          rank,
          amount: c.allTimeBid,
          hoursAgo: c.hoursAgo,
        };
      });
    return resolve(entries);
  },

  async getStats(): Promise<LeaderboardStats> {
    return resolve({
      visitors: DEMO_VISITORS,
      totalClaimed: store.reduce((sum, c) => sum + c.allTimeBid, 0),
      creatorsListed: store.length,
    });
  },

  async resetDemoData(): Promise<void> {
    store = clone(SEED_CREATORS);
    persist();
    return resolve(undefined);
  },
};

