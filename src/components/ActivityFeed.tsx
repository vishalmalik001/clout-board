import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ActivityEntry } from "../types";
import { api } from "../api";
import { formatAgo, formatCurrency } from "../utils/format";
import { EmptyState } from "./EmptyState";

function describe(entry: ActivityEntry) {
  switch (entry.kind) {
    case "claimed-top":
      return (
        <>
          took <b>#1</b>
        </>
      );
    case "moved":
      return (
        <>
          moved to <b>#{entry.rank}</b>
        </>
      );
    case "entered":
      return <>joined the board</>;
  }
}

export function ActivityFeed({ refreshKey }: { refreshKey: number }) {
  const [items, setItems] = useState<ActivityEntry[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getActivity(5)
      .then((list) => {
        if (cancelled) return;
        setItems(list);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <section className="panel" aria-labelledby="activity-title">
      <div className="panel__head">
        <h2 id="activity-title" className="panel__title">
          Live activity
        </h2>
      </div>
      {failed ? (
        <EmptyState compact title="Activity is unavailable right now" />
      ) : items.length === 0 ? (
        <EmptyState compact title="No activity yet" description="New claims appear here as soon as they are paid." />
      ) : (
        <ul className="feed">
          {items.map((a) => (
            <li className="feed__item" key={a.creatorId}>
              <span className="feed__text">
                <Link to={`/c/${a.creatorId}`}>
                  <strong>{a.handle}</strong>
                </Link>{" "}
                {describe(a)}
              </span>
              <span className="feed__amount num">{formatCurrency(a.amount)}</span>
              <span className="feed__time">{formatAgo(a.hoursAgo)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
