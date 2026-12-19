import type { ActivityEntry, Category, CategoryStats, Creator, CreatorProfile, LeaderboardStats, Platform, RankedCreator } from "../../src/types";
import type {
  ActivityResponse, CategoriesResponse, CreatorProfileResponse, LeaderboardResponse, SearchResponse, StatsResponse,
} from "../../src/contracts";
import { CATEGORIES, isCategory } from "../../src/domain/categories";
import { ApiError } from "../../src/contracts/errors";
import { queries, type Db, type RankedRow } from "./db";
import { badRequest } from "./http";

/** Public reads. Response shapes and ordering match the mock client exactly (see src/api/mock/mockClient.ts). */

const HOUR_MS = 3_600_000;

export function hoursSince(iso: string | null, now: number): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - Date.parse(iso)) / HOUR_MS));
}

export function toCreator(r: RankedRow, now: number): Creator {
  return {
    id: r.id,
    handle: r.handle,
    platform: r.platform as Platform,
    category: r.category as Category,
    description: r.description,
    audience: Number(r.audience),
    allTimeBid: Number(r.all_time_cents) / 100,
    todayBid: Number(r.today_cents) / 100,
    clicks: 0, // click tracking is not implemented
    hoursAgo: hoursSince(r.last_credit_at, now),
  };
}

export function toRanked(r: RankedRow, now: number): RankedCreator {
  return { ...toCreator(r, now), rank: Number(r.rank), value: Number(r.value_cents) / 100 };
}

function parseMode(v: string | null): "today" | "all" {
  if (v === null || v === "today") return "today";
  if (v === "all") return "all";
  throw badRequest("mode must be \"today\" or \"all\".");
}

export async function getLeaderboard(db: Db, url: URL, now: number): Promise<LeaderboardResponse> {
  const mode = parseMode(url.searchParams.get("mode"));
  const cat = url.searchParams.get("category");
  if (cat !== null && cat !== "All" && !isCategory(cat)) throw badRequest("Unknown category.");
  const rows = await queries.ranked(db, mode, cat && cat !== "All" ? cat : null);
  return { creators: rows.map((r) => toRanked(r, now)) };
}

export async function getCreator(db: Db, idOrHandle: string, now: number): Promise<CreatorProfileResponse> {
  if (idOrHandle.length > 100) throw new ApiError("NOT_FOUND", "We couldn't find that creator.", 404);
  const needle = idOrHandle.toLowerCase();
  const all = await queries.ranked(db, "all");
  const found = all.find((c) => c.id.toLowerCase() === needle || c.handle.toLowerCase() === needle);
  if (!found) throw new ApiError("NOT_FOUND", "We couldn't find that creator.", 404);
  const today = await queries.ranked(db, "today");
  const todayIndex = today.findIndex((c) => c.id === found.id);
  const categoryRank = all.filter((c) => c.category === found.category).findIndex((c) => c.id === found.id) + 1;
  const profile: CreatorProfile = {
    creator: toCreator(found, now),
    allTimeRank: Number(found.rank),
    todayRank: todayIndex === -1 ? null : todayIndex + 1,
    categoryRank,
  };
  return { profile };
}

export async function searchCreators(db: Db, url: URL, now: number): Promise<SearchResponse> {
  const raw = url.searchParams.get("q") ?? "";
  if (raw.length > 100) throw badRequest("Search is too long.");
  const q = raw.trim().toLowerCase().replace(/^@/, "");
  const all = (await queries.ranked(db, "all")).map((r) => toRanked(r, now));
  if (!q) return { creators: all.slice(0, 8) };
  const hits = all.filter((c) => `${c.handle} ${c.description} ${c.category} ${c.platform}`.toLowerCase().includes(q));
  return { creators: hits.slice(0, 20) };
}

export async function getCategoryStats(db: Db, now: number): Promise<CategoriesResponse> {
  const all = (await queries.ranked(db, "all")).map((r) => toCreator(r, now));
  const categories: CategoryStats[] = CATEGORIES.map((category) => {
    const items = all.filter((c) => c.category === category);
    const freshestHoursAgo = items.length ? Math.min(...items.map((c) => c.hoursAgo)) : null;
    return { category, claims: items.length, freshestHoursAgo, leader: items[0] ?? null, items };
  });
  return { categories };
}

export async function getActivity(db: Db, url: URL, now: number): Promise<ActivityResponse> {
  const n = Number(url.searchParams.get("limit") ?? "5");
  const limit = Number.isInteger(n) ? Math.min(Math.max(n, 1), 50) : 5;
  const rows = await queries.activity(db, limit);
  const activity: ActivityEntry[] = rows.map((r) => ({
    creatorId: r.id,
    handle: r.handle,
    kind: r.kind,
    rank: Number(r.rank),
    amount: Number(r.all_time_cents) / 100,
    hoursAgo: hoursSince(r.last_credit_at, now),
  }));
  return { activity };
}

export async function getStats(db: Db, visitorDisplayMin: number): Promise<StatsResponse> {
  const s = await queries.stats(db);
  const visitorsTotal = Number(s.visitors_total);
  const stats: LeaderboardStats = {
    visitors: visitorsTotal >= visitorDisplayMin ? visitorsTotal : null,
    totalClaimed: Number(s.total_claimed_cents) / 100,
    creatorsListed: Number(s.listings_count),
  };
  return { stats };
}
