import { beforeAll, describe, expect, it } from "vitest";
import { mockClient } from "../../src/api/mock/mockClient";
import { handleApi } from "../src/app";
import type { Db } from "../src/db";
import { fakeDodo, testConfig, testDb } from "./helpers";

/**
 * The live API must return the same data as the mock client when both start from the same seed.
 * Differences by design: `clicks` (not tracked live: always 0), activity `kind` (the mock derives it from clicks),
 * and `visitors` (the mock shows a placeholder; live hides it below the display minimum).
 */
let db: Db;
const config = testConfig();
const api = async (path: string) => {
  const res = await handleApi(new Request(`https://cloutboard.test${path}`), { db, dodo: fakeDodo().client, config });
  expect(res.status, path).toBe(200);
  return res.json();
};
const noClicks = <T extends { clicks?: number }>(c: T) => ({ ...c, clicks: 0 });

beforeAll(async () => {
  ({ db } = await testDb({ seed: true }));
});

describe("live API matches the mock on the demo seed", () => {
  for (const mode of ["today", "all"] as const) {
    for (const category of ["All", "Gaming", "Beauty", "Tech", "Finance"] as const) {
      it(`leaderboard ${mode} ${category}`, async () => {
        const live = await api(`/api/leaderboard?mode=${mode}&category=${category}`);
        const mock = (await mockClient.getLeaderboard(mode, category)).map(noClicks);
        expect(live.creators).toEqual(mock);
      });
    }
  }

  for (const q of ["", "@neha", "gaming", "YouTube", "zzz", "  Studio "]) {
    it(`search ${JSON.stringify(q)}`, async () => {
      const live = await api(`/api/search?q=${encodeURIComponent(q)}`);
      expect(live.creators).toEqual((await mockClient.searchCreators(q)).map(noClicks));
    });
  }

  for (const id of ["wanderwithneha", "pixelpatch", "@studio.mira", "currymadeeasy"]) {
    it(`creator ${id}`, async () => {
      const live = await api(`/api/creators/${encodeURIComponent(id)}`);
      const mock = await mockClient.getCreator(id);
      expect(live.profile).toEqual({ ...mock!, creator: noClicks(mock!.creator) });
    });
  }

  it("categories", async () => {
    const live = await api("/api/categories");
    const mock = (await mockClient.getCategoryStats()).map((c) => ({
      ...c, leader: c.leader && noClicks(c.leader), items: c.items.map(noClicks),
    }));
    expect(live.categories).toEqual(mock);
  });

  it("activity (same creators, order, ranks and amounts)", async () => {
    const live = await api("/api/activity?limit=5");
    const pick = (a: { creatorId: string; rank: number; amount: number; hoursAgo: number }) => ({ creatorId: a.creatorId, rank: a.rank, amount: a.amount, hoursAgo: a.hoursAgo });
    expect(live.activity.map(pick)).toEqual((await mockClient.getActivity(5)).map(pick));
  });

  it("stats totals (visitors hidden below the minimum)", async () => {
    const live = await api("/api/stats");
    const mock = await mockClient.getStats();
    expect(live.stats).toEqual({ ...mock, visitors: null });
  });

  it("unknown creator is a 404 envelope", async () => {
    const res = await handleApi(new Request("https://cloutboard.test/api/creators/nobody"), { db, dodo: fakeDodo().client, config });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "NOT_FOUND", message: "We couldn't find that creator." } });
  });
});
