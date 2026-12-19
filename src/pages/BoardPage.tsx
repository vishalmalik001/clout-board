import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Category, RankedCreator, RankMode } from "../types";
import { isCategory } from "../domain/categories";
import { useLeaderboard } from "../hooks/useLeaderboard";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../api";
import { formatCurrency } from "../utils/format";
import { IS_DEMO } from "../siteMode";
import { LeaderboardTabs } from "../components/LeaderboardTabs";
import { ClaimHero } from "../components/ClaimHero";
import { CategoryNav } from "../components/CategoryNav";
import { Leaderboard } from "../components/Leaderboard";
import { ErrorState } from "../components/ErrorState";
import { ActivityFeed } from "../components/ActivityFeed";
import { RankingSidebar } from "../components/RankingSidebar";
import { StatsSection } from "../components/StatsSection";
import { BidModal } from "../components/BidModal";
import { Toast } from "../components/Toast";
import type { ToastMessage } from "../components/Toast";

export function BoardPage() {
  const [params, setParams] = useSearchParams();

  // The URL is the single source of truth for mode + category, so views are shareable.
  const mode: RankMode = params.get("mode") === "all" ? "all" : "today";
  const rawCategory = params.get("category");
  const category: Category | "All" = isCategory(rawCategory) ? rawCategory : "All";

  const board = useLeaderboard(mode, category);
  const [overall, setOverall] = useState<RankedCreator[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [bidTarget, setBidTarget] = useState<RankedCreator | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useDocumentTitle(mode === "today" ? "Today's creator leaderboard" : "All-time creator leaderboard");

  // Unfiltered ranking for the active mode: drives the hero amount and rank preview.
  useEffect(() => {
    let cancelled = false;
    api
      .getLeaderboard(mode, "All")
      .then((list) => {
        if (!cancelled) setOverall(list);
      })
      .catch(() => {
        // The main board shows the error state; the hero just keeps its previous suggestion.
      });
    return () => {
      cancelled = true;
    };
  }, [mode, refreshKey]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!flashId) return;
    const t = window.setTimeout(() => setFlashId(null), 1800);
    return () => window.clearTimeout(t);
  }, [flashId]);

  const updateView = useCallback(
    (next: { mode?: RankMode; category?: Category | "All" }) => {
      const p = new URLSearchParams(params);
      const m = next.mode ?? mode;
      const c = next.category ?? category;
      if (m === "all") p.set("mode", "all");
      else p.delete("mode");
      if (c === "All") p.delete("category");
      else p.set("category", c);
      setParams(p, { replace: true });
    },
    [params, mode, category, setParams],
  );

  const afterChange = (id: string, text: string) => {
    setRefreshKey((k) => k + 1);
    setFlashId(id);
    setToast({ id: Date.now(), text });
  };

  async function handleClaim(input: Parameters<typeof board.claim>[0]) {
    const result = await board.claim(input);
    if (!result) return; // on the way to checkout
    const suffix = IS_DEMO ? " (demo)" : "";
    afterChange(
      result.creator.id,
      result.created
        ? `${result.creator.handle} entered the board at ${formatCurrency(result.chargedAmount)}${suffix}`
        : `${result.creator.handle} raised by ${formatCurrency(result.chargedAmount)}${suffix}`,
    );
  }

  async function handleOutbid(id: string, amount: number) {
    const target = bidTarget;
    const applied = await board.outbid(id, amount);
    if (!applied) return; // on the way to checkout
    setBidTarget(null);
    afterChange(id, `${target?.handle ?? "Listing"} now at ${formatCurrency(amount)}${IS_DEMO ? " (demo)" : ""}`);
  }

  async function handleReset() {
    await board.resetDemo?.();
    setRefreshKey((k) => k + 1);
    setToast({ id: Date.now(), text: "Demo data reset" });
  }

  function focusClaim() {
    const el = document.getElementById("claim-handle");
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }

  return (
    <>
      <main id="main" className="page">
        <LeaderboardTabs mode={mode} onChange={(m) => updateView({ mode: m })} />
        <ClaimHero mode={mode} allCreators={overall} onClaim={async (input) => handleClaim(input)} />

        <div className="board-layout">
          <section aria-labelledby="board-title">
            <div className="section-head">
              <h2 id="board-title" className="section-title">
                {mode === "today" ? "Today's leaderboard" : "All-time leaderboard"}
              </h2>
              <span className="section-meta">
                {board.creators.length} {board.creators.length === 1 ? "creator" : "creators"}
              </span>
            </div>
            <CategoryNav active={category} onChange={(c) => updateView({ category: c })} />
            {board.error ? (
              <ErrorState message="Something went wrong." onRetry={() => void board.refresh()} />
            ) : (
              <Leaderboard
                creators={board.creators}
                loading={board.loading}
                mode={mode}
                category={category}
                flashId={flashId}
                onOutbidClick={setBidTarget}
                onClaimClick={focusClaim}
              />
            )}
          </section>

          <aside className="sidebar" aria-label="Activity and secondary ranking">
            <ActivityFeed refreshKey={refreshKey} />
            <RankingSidebar
              otherMode={mode === "today" ? "all" : "today"}
              refreshKey={refreshKey}
              onViewAll={() => updateView({ mode: mode === "today" ? "all" : "today" })}
            />
          </aside>
        </div>

        <StatsSection refreshKey={refreshKey} onReset={board.resetDemo ? () => void handleReset() : undefined} />
      </main>

      <BidModal creator={bidTarget} mode={mode} onCancel={() => setBidTarget(null)} onConfirm={handleOutbid} />
      <Toast message={toast} />
    </>
  );
}
