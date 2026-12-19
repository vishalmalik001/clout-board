import { Link } from "react-router-dom";
import type { CategoryStats } from "../types";
import { Avatar } from "./Avatar";
import { formatCurrency } from "../utils/format";

interface CategoryCardProps {
  stats: CategoryStats;
  mostActive: boolean;
}

export function CategoryCard({ stats, mostActive }: CategoryCardProps) {
  const { category, claims, leader, items } = stats;
  return (
    <Link to={`/?mode=all&category=${category}`} className="cat-card" aria-label={`${category}: ${claims} creators. Open leaderboard`}>
      <div className="cat-card__head">
        <h3 className="cat-card__name">
          {category}
          {mostActive && <span className="tag">Most active</span>}
        </h3>
        <span className="cat-card__count">
          {claims} {claims === 1 ? "creator" : "creators"}
        </span>
      </div>

      {leader ? (
        <ol className="cat-card__list">
          {items.slice(0, 3).map((c, i) => (
            <li className={`cat-row${i === 0 ? " is-leader" : ""}`} key={c.id}>
              <span className="side-row__rank">#{i + 1}</span>
              <Avatar handle={c.handle} size={i === 0 ? 34 : 28} />
              <span className="side-row__name">{c.handle}</span>
              <span className="side-row__bid">{formatCurrency(c.allTimeBid)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="cat-card__empty">No creators yet. Be the first to claim #1.</p>
      )}
      <span className="cat-card__cta" aria-hidden="true">
        View {category} leaderboard →
      </span>
    </Link>
  );
}
