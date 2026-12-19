import { useCallback, useEffect, useState } from "react";
import type { CategoryStats } from "../types";
import { api } from "../api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { CategoryCard } from "../components/CategoryCard";
import { ErrorState } from "../components/ErrorState";

export function CategoriesPage() {
  useDocumentTitle("Explore creator rankings");
  const [stats, setStats] = useState<CategoryStats[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api.getCategoryStats()
      .then(setStats)
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const freshest = stats
    ? stats.filter((s) => s.claims > 0).reduce<CategoryStats | null>((best, s) => (best === null || (s.freshestHoursAgo ?? Infinity) < (best.freshestHoursAgo ?? Infinity) ? s : best), null)
    : null;

  return (
    <main id="main" className="page">
      <div className="page-head">
        <h1 className="page-head__title">Explore creator rankings</h1>
        <p className="page-head__lede">
          Every niche has its own leaderboard. Pick a category to see who holds #1 and what it would take to outbid them.
        </p>
      </div>

      {failed ? (
        <ErrorState onRetry={load} />
      ) : stats === null ? (
        <p className="section-meta" role="status">
          Loading categories…
        </p>
      ) : (
        <ul className="cat-grid">
          {stats.map((s) => (
            <li key={s.category}>
              <CategoryCard stats={s} mostActive={freshest?.category === s.category} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
