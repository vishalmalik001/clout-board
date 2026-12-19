import type { Category, RankedCreator, RankMode } from "../types";
import { CreatorCard } from "./CreatorCard";
import { EmptyState } from "./EmptyState";
import { LeaderboardSkeleton } from "./Skeleton";

interface LeaderboardProps {
  creators: RankedCreator[];
  loading: boolean;
  mode: RankMode;
  category: Category | "All";
  flashId: string | null;
  onOutbidClick: (creator: RankedCreator) => void;
  onClaimClick: () => void;
}

export function Leaderboard({ creators, loading, mode, category, flashId, onOutbidClick, onClaimClick }: LeaderboardProps) {
  if (loading && creators.length === 0) return <LeaderboardSkeleton />;

  if (creators.length === 0) {
    const inCategory = category !== "All";
    return (
      <EmptyState
        title={inCategory ? `No ${category} flags yet` : mode === "today" ? "Open water today" : "The chart is empty"}
        description={
          inCategory
            ? `Be the first ${category} creator to take #1.`
            : "No one has raised a flag yet. Be the first to take #1."
        }
        action={
          <button type="button" className="btn btn--primary" onClick={onClaimClick}>
            Take #1
          </button>
        }
      />
    );
  }

  return (
    <ol className="rows">
      {creators.map((c) => (
        <CreatorCard key={c.id} creator={c} flash={c.id === flashId} onOutbidClick={onOutbidClick} />
      ))}
    </ol>
  );
}
