import { useEffect, useState } from "react";
import type { LeaderboardStats } from "../types";
import { api } from "../api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatCurrency } from "../utils/format";
import { StatTile } from "../components/StatTile";

export function AboutPage() {
  useDocumentTitle("About");
  const [stats, setStats] = useState<LeaderboardStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api.getStats().then((s) => {
      if (!cancelled) setStats(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main id="main" className="page page--narrow">
      <div className="page-head">
        <h1 className="page-head__title">About CloutBoard</h1>
        <p className="page-head__lede">
          A public leaderboard where Instagram and YouTube creators compete for visibility. Rank is simply what you pay.
        </p>
      </div>
      <div className="prose">
        <p>
          There is no algorithm and no hidden scoring. If you want the top spot on a board, you pay more than whoever
          holds it today. Every listing links to a creator profile, so a higher rank means more eyes on you.
        </p>
        <h2>Demo statistics</h2>
        <p>This build is a demo. The figures below are placeholders derived from sample data, not real traffic or revenue.</p>
        <div className="stat-grid">
          <StatTile value={stats ? stats.creatorsListed.toLocaleString("en-US") : "–"} label="Creators listed" />
          <StatTile value={stats ? formatCurrency(stats.totalClaimed) : "–"} label="Total claimed (demo)" />
          {(stats === null || stats.visitors !== null) && (
            <StatTile value={stats?.visitors != null ? stats.visitors.toLocaleString("en-US") : "–"} label="Visitors (demo)" />
          )}
        </div>
        <p>Nothing here charges real money yet, and data is stored only in your browser.</p>
      </div>
    </main>
  );
}
