import { useEffect, useState } from "react";
import type { LeaderboardStats } from "../types";
import { api } from "../api";
import { formatCurrency } from "../utils/format";
import { StatTile } from "./StatTile";
import { IS_DEMO } from "../siteMode";

interface StatsSectionProps {
  refreshKey: number;
  /** Omitted when the active API has no demo data to reset. */
  onReset?: () => void;
}

export function StatsSection({ refreshKey, onReset }: StatsSectionProps) {
  const [stats, setStats] = useState<LeaderboardStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getStats()
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch(() => {
        // Figures stay as "–"; the board itself reports load errors.
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <section className="stats" aria-labelledby="stats-title">
      <div className="stats__head">
        <h2 id="stats-title" className="section-title">
          {IS_DEMO ? "Demo statistics" : "Board statistics"}
        </h2>
        <p className="stats__note">
          {IS_DEMO
            ? "Placeholder figures for this demo build, not real traffic or revenue."
            : "Visitors are counted once per day per device."}
        </p>
      </div>
      <div className="stat-grid">
        <StatTile value={stats ? stats.creatorsListed.toLocaleString("en-US") : "–"} label="Creators listed" />
        <StatTile value={stats ? formatCurrency(stats.totalClaimed) : "–"} label={IS_DEMO ? "Total claimed (demo)" : "Total claimed"} />
        {(stats === null || stats.visitors !== null) && (
          <StatTile value={stats?.visitors != null ? stats.visitors.toLocaleString("en-US") : "–"} label={IS_DEMO ? "Visitors (demo)" : "Visitors"} />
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
