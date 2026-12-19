import { useCallback, useEffect, useRef, useState } from "react";
import type { Category, RankMode, RankedCreator } from "../types";
import type { ClaimRequest, ClaimResponse } from "../contracts";
import { api } from "../api";
import { purchaseBid, purchaseClaim } from "./purchase";

export interface UseLeaderboardResult {
  creators: RankedCreator[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  /** Resolves null when the visitor is being sent to checkout. */
  claim: (input: Omit<ClaimRequest, "mode">) => Promise<ClaimResponse | null>;
  /** Resolves false when the visitor is being sent to checkout. */
  outbid: (id: string, amount: number) => Promise<boolean>;
  /** Undefined when the active API client has no demo data to reset (i.e. not the mock). */
  resetDemo: (() => Promise<void>) | undefined;
}

/**
 * Loads and mutates the leaderboard for a given mode + category.
 * Mode and category are inputs (the page derives them from the URL), so the
 * address bar is the single source of truth and filtered views are shareable.
 */
export function useLeaderboard(mode: RankMode, category: Category | "All"): UseLeaderboardResult {
  const [creators, setCreators] = useState<RankedCreator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++latest.current;
    setLoading(true);
    try {
      const list = await api.getLeaderboard(mode, category);
      if (requestId !== latest.current) return; // a newer request superseded this one
      setCreators(list);
      setError(null);
    } catch {
      if (requestId !== latest.current) return;
      setError("We couldn't load the leaderboard.");
    } finally {
      if (requestId === latest.current) setLoading(false);
    }
  }, [mode, category]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const claim = useCallback(
    async (input: Omit<ClaimRequest, "mode">) => {
      const outcome = await purchaseClaim({ ...input, mode });
      if (outcome.status === "redirecting") return null;
      await refresh();
      return outcome.result;
    },
    [mode, refresh],
  );

  const outbid = useCallback(
    async (id: string, amount: number) => {
      const outcome = await purchaseBid({ creatorId: id, amount, mode });
      if (outcome.status === "redirecting") return false;
      await refresh();
      return true;
    },
    [mode, refresh],
  );

  const resetDemo = useCallback(async () => {
    await api.resetDemoData?.();
    await refresh();
  }, [refresh]);

  return { creators, loading, error, refresh, claim, outbid, resetDemo: api.resetDemoData ? resetDemo : undefined };
}
