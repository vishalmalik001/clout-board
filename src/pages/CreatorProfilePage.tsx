import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { CreatorProfile, RankedCreator } from "../types";
import { api } from "../api";
import { purchaseBid } from "../hooks/purchase";
import { IS_DEMO } from "../siteMode";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { Avatar } from "../components/Avatar";
import { BidModal } from "../components/BidModal";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PlatformBadge } from "../components/PlatformBadge";
import { StatTile } from "../components/StatTile";
import { Toast } from "../components/Toast";
import type { ToastMessage } from "../components/Toast";
import { audienceLabel, formatAgo, formatCurrency } from "../utils/format";

/** Creator profile. No external YouTube/Instagram APIs are used. */
export function CreatorProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [bidOpen, setBidOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const asRanked = useMemo<RankedCreator | null>(
    () => (profile ? { ...profile.creator, rank: profile.allTimeRank, value: profile.creator.allTimeBid } : null),
    [profile],
  );

  useDocumentTitle(profile ? `${profile.creator.handle}: ${profile.creator.category} creator ranking` : "Creator profile");

  const load = useCallback(async () => {
    if (!id) {
      setStatus("missing");
      return;
    }
    try {
      const found = await api.getCreator(id);
      if (!found) {
        setStatus("missing");
        return;
      }
      setProfile(found);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [id]);

  useEffect(() => {
    setStatus("loading");
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (status === "loading") {
    return (
      <main id="main" className="page page--narrow">
        <p className="section-meta" role="status">
          Loading creator…
        </p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main id="main" className="page page--narrow">
        <ErrorState as="h1" onRetry={() => void load()} />
      </main>
    );
  }

  if (status === "missing" || !profile) {
    return (
      <main id="main" className="page page--narrow">
        <EmptyState
          as="h1"
          title="We couldn't find that creator"
          description="They may not be on the board yet."
          action={
            <Link to="/" className="btn btn--primary">
              Back to the leaderboard
            </Link>
          }
        />
      </main>
    );
  }

  const { creator, allTimeRank, todayRank, categoryRank } = profile;
  async function confirmBid(creatorId: string, amount: number) {
    const outcome = await purchaseBid({ creatorId, amount, mode: "all" });
    if (outcome.status === "redirecting") return;
    setBidOpen(false);
    await load();
    setToast({ id: Date.now(), text: `${creator.handle} now at ${formatCurrency(amount)}${IS_DEMO ? " (demo)" : ""}` });
  }

  return (
    <main id="main" className="page page--narrow">
      <Link to="/" className="profile__back">
        ← Leaderboard
      </Link>

      <div className="profile__head">
        <Avatar handle={creator.handle} size={64} />
        <div>
          <h1 className="profile__name">{creator.handle}</h1>
          <div className="profile__meta">
            <PlatformBadge platform={creator.platform} />
            <span>{audienceLabel(creator)}</span>
            <span>{creator.category}</span>
          </div>
        </div>
      </div>

      <p className="profile__about">{creator.description}</p>

      <div className="profile__grid">
        <StatTile lead value={`#${allTimeRank}`} label="Current rank (all-time)" />
        <StatTile value={`#${categoryRank}`} label={`Rank in ${creator.category}`} />
        <StatTile value={todayRank ? `#${todayRank}` : "–"} label={todayRank ? "Today's rank" : "Not on today's board"} />
        <StatTile value={formatCurrency(creator.allTimeBid)} label="Current bid" />
        <StatTile value={formatAgo(creator.hoursAgo)} label="Last claimed" />
      </div>

      <div className="profile__actions">
        <button type="button" className="btn btn--primary" onClick={() => setBidOpen(true)}>
          Outbid this creator
        </button>
        <Link to={`/?mode=all&category=${creator.category}`} className="btn btn--ghost">
          See {creator.category} leaderboard
        </Link>
      </div>
      <p className="profile__note">
        {IS_DEMO
          ? "Demo data. No real payment is charged and no Instagram or YouTube data is fetched."
          : "Amounts come from completed payments. CloutBoard does not verify that a listing is run by the creator, and no Instagram or YouTube data is fetched."}
      </p>

      <BidModal creator={bidOpen ? asRanked : null} mode="all" onCancel={() => setBidOpen(false)} onConfirm={confirmBid} />
      <Toast message={toast} />
    </main>
  );
}
