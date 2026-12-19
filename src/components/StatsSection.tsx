import { useEffect, useState } from "react";
import type { LeaderboardStats } from "../types";
import { api } from "../api";
import { formatCurrency } from "../utils/format";
import { StatTile } from "./StatTile";

interface StatsSectionProps {
  refreshKey: number;
  /** Omitted when the active API has no demo data to reset. */
  onReset?: () => void;
}

export function StatsSection({ refreshKey, onReset }: StatsSectionProps) {
  const [stats, setStats] = useState<LeaderboardStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api.getStats().then((s) => {
      if (!cancelled) setStats(s);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <section className="stats" aria-labelledby="stats-title">
      <div className="stats__head">
        <h2 id="stats-title" className="section-title">
          Demo statistics
        </h2>
        <p className="stats__note">Placeholder figures for this demo build, not real traffic or revenue.</p>
      </div>
      <div className="stat-grid">
        <StatTile value={stats ? stats.creatorsListed.toLocaleString("en-US") : "–"} label="Creators listed" />
        <StatTile value={stats ? formatCurrency(stats.totalClaimed) : "–"} label="Total claimed (demo)" />
        {(stats === null || stats.visitors !== null) && (
          <StatTile value={stats?.visitors != null ? stats.visitors.toLocaleString("en-US") : "–"} label="Visitors (demo)" />
        )}
      </div>
      {onReset && (
        <button type="button" className="link-btn stats__reset" onClick={onReset}>
          Reset demo data
        </button>
      )}
    </section>
  );
}
