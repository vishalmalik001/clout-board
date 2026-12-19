import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { FormEvent } from "react";
import type { Category, Platform, RankedCreator, RankMode } from "../types";
import type { ClaimRequest } from "../contracts";
import { CATEGORIES } from "../domain/categories";
import { MIN_BID, MIN_OUTBID_INCREMENT } from "../domain/rules";
import { IS_DEMO } from "../siteMode";
import { formatCurrency } from "../utils/format";

const PLATFORMS: Platform[] = ["YouTube", "Instagram"];

interface ClaimHeroProps {
  mode: RankMode;
  /** Unfiltered ranked list for the active mode; used only for the local rank preview. */
  allCreators: RankedCreator[];
  onClaim: (input: Omit<ClaimRequest, "mode">) => Promise<void>;
}

function parseAmount(text: string): number {
  const n = Math.floor(Number(text));
  return Number.isFinite(n) && n >= MIN_BID ? n : MIN_BID;
}

export function ClaimHero({ mode, allCreators, onClaim }: ClaimHeroProps) {
  const holder = allCreators[0] ?? null;
  const topValue = holder?.value ?? 0;
  const [amountText, setAmountText] = useState(String(topValue + MIN_OUTBID_INCREMENT));
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<Platform>("YouTube");
  const [category, setCategory] = useState<Category | "">("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Re-suggest "just enough for #1" whenever the top bid changes (new mode, claim, reset).
  useEffect(() => {
    setAmountText(String(Math.max(MIN_BID, topValue + MIN_OUTBID_INCREMENT)));
  }, [topValue, mode]);

  const amount = parseAmount(amountText);
  const previewRank = 1 + allCreators.filter((c) => c.value >= amount).length;
  const period = mode === "today" ? "today" : "all-time";

  function step(delta: number) {
    setAmountText(String(Math.max(MIN_BID, amount + delta)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!handle.trim()) {
      setError("Enter your Instagram or YouTube handle.");
      return;
    }
    if (!category) {
      setError("Choose a category for your listing.");
      return;
    }
    setSubmitting(true);
    try {
      await onClaim({ handle, platform, category, amount });
      setHandle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That claim couldn't be placed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="hero" aria-labelledby="hero-title">
      <p className="hero__eyebrow">The public leaderboard for YouTube &amp; Instagram creators</p>
      <h1 id="hero-title" className="hero__title">
        {mode === "today" ? "Be #1 today." : "Be #1 of all time."}
      </h1>
      <p className="hero__holder">
        {holder ? (
          <>
            Currently held by <Link to={`/c/${holder.id}`}>{holder.handle}</Link> at{" "}
            <strong>{formatCurrency(holder.value)}</strong>.
          </>
        ) : (
          "The top spot is open. Claim it first."
        )}
      </p>

      <div className="amount" role="group" aria-label="Amount to claim, in dollars">
        <button type="button" className="amount__btn" aria-label="Decrease amount by $1" onClick={() => step(-1)}>
          −
        </button>
        <label className="amount__field">
          <span className="sr-only">Amount in dollars</span>
          <span className="amount__cur" aria-hidden="true">
            $
          </span>
          <input
            className="amount__input"
            type="number"
            inputMode="numeric"
            min={MIN_BID}
            step={1}
            value={amountText}
            style={{ width: `${Math.max(String(amountText).length, 2) + 0.5}ch` }}
            onChange={(e) => setAmountText(e.target.value)}
            onBlur={() => setAmountText(String(amount))}
          />
        </label>
        <button type="button" className="amount__btn" aria-label="Increase amount by $1" onClick={() => step(1)}>
          +
        </button>
      </div>

      <form className="claim" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="claim__row">
          <label>
            <span className="sr-only">Your Instagram or YouTube handle</span>
            <input
              id="claim-handle"
              className="field"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Your Instagram or YouTube handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              aria-invalid={error !== null && !handle.trim()}
            />
          </label>
        </div>
        <div className="claim__row claim__row--split">
          <fieldset className="segmented" style={{ margin: 0, minWidth: 0 }}>
            <legend className="sr-only">Platform</legend>
            {PLATFORMS.map((p) => (
              <label key={p} className={`seg${platform === p ? " is-active" : ""}`}>
                <input
                  className="sr-only"
                  type="radio"
                  name="platform"
                  value={p}
                  checked={platform === p}
                  onChange={() => setPlatform(p)}
                />
                {p}
              </label>
            ))}
          </fieldset>
          <label>
            <span className="sr-only">Category</span>
            <select className="field" value={category} onChange={(e) => setCategory(e.target.value as Category | "")}>
              <option value="">Category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting && !IS_DEMO ? "Opening checkout…" : "Claim my spot"}
          </button>
        </div>
      </form>

      {error ? (
        <p className="hero__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hero__preview" aria-live="polite">
          That puts you at <strong>#{previewRank}</strong> {period}.
        </p>
      )}
    </section>
  );
}
