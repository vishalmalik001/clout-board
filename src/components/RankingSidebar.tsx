import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { RankedCreator, RankMode } from "../types";
import { api } from "../api";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";
import { formatCurrency } from "../utils/format";

interface RankingSidebarProps {
  /** The board NOT currently shown in the main column. */
  otherMode: RankMode;
  refreshKey: number;
  onViewAll: () => void;
}

export function RankingSidebar({ otherMode, refreshKey, onViewAll }: RankingSidebarProps) {
  const [items, setItems] = useState<RankedCreator[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getLeaderboard(otherMode, "All")
      .then((list) => {
        if (cancelled) return;
        setItems(list.slice(0, 6));
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [otherMode, refreshKey]);

  const title = otherMode === "today" ? "Today's chart" : "All-time chart";

  return (
    <section className="panel" aria-labelledby="side-title">
      <div className="panel__head">
        <h2 id="side-title" className="panel__title">
          {title}
        </h2>
        <button type="button" className="link-btn" onClick={onViewAll}>
          View all
        </button>
      </div>
      {failed ? (
        <EmptyState compact title="This ranking is unavailable right now" />
      ) : items.length === 0 ? (
        <EmptyState compact title={otherMode === "today" ? "Open water today" : "The chart is empty"} description="Be the first to take #1." />
      ) : (
        <ol className="side-list">
          {items.map((c) => (
            <li key={c.id}>
              <Link to={`/c/${c.id}`} className="side-row">
                <span className="side-row__rank">#{c.rank}</span>
                <Avatar handle={c.handle} size={28} />
                <span className="side-row__name">{c.handle}</span>
                <span className="side-row__bid">{formatCurrency(c.value)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
