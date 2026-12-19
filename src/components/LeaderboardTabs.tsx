import type { RankMode } from "../types";
import { useCountdownToUtcMidnight } from "../hooks/useCountdown";

interface LeaderboardTabsProps {
  mode: RankMode;
  onChange: (mode: RankMode) => void;
}

export function LeaderboardTabs({ mode, onChange }: LeaderboardTabsProps) {
  const countdown = useCountdownToUtcMidnight(mode === "today");
  return (
    <div className="period">
      <div className="segmented segmented--lg" role="group" aria-label="Leaderboard period">
        <button
          type="button"
          className={`seg${mode === "today" ? " is-active" : ""}`}
          aria-pressed={mode === "today"}
          onClick={() => onChange("today")}
        >
          Today
        </button>
        <button
          type="button"
          className={`seg${mode === "all" ? " is-active" : ""}`}
          aria-pressed={mode === "all"}
          onClick={() => onChange("all")}
        >
          All-time
        </button>
      </div>
      <p className="period__note">
        {mode === "today" ? (
          <>
            New voyage in <span className="num">{countdown}</span> (midnight UTC)
          </>
        ) : (
          "Every payment ever made. This chart never resets."
        )}
      </p>
    </div>
  );
}
