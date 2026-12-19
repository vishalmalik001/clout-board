/** Placeholder rows shown while the first page of data loads. */
export function LeaderboardSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rows" aria-busy="true" aria-label="Loading leaderboard">
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton-row" key={i} />
      ))}
    </div>
  );
}
