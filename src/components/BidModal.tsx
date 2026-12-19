import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { RankedCreator, RankMode } from "../types";
import { MIN_OUTBID_INCREMENT } from "../domain/rules";
import { useDialog } from "../hooks/useDialog";
import { formatCurrency } from "../utils/format";
import { SITE_MODE } from "../siteMode";

interface BidModalProps {
  creator: RankedCreator | null;
  mode: RankMode;
  onCancel: () => void;
  onConfirm: (id: string, amount: number) => Promise<void>;
}

export function BidModal({ creator, mode, onCancel, onConfirm }: BidModalProps) {
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const inputId = useId();

  const minimum = creator ? creator.value + MIN_OUTBID_INCREMENT : 0;

  useEffect(() => {
    if (creator) {
      setAmountText(String(creator.value + MIN_OUTBID_INCREMENT));
      setError(null);
      setSubmitting(false);
    }
  }, [creator]);

  useDialog(creator !== null, onCancel, sheetRef, inputRef);

  if (!creator) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!creator) return;
    const amount = Math.floor(Number(amountText));
    if (!Number.isFinite(amount) || amount < minimum) {
      setError(`Your bid must be at least ${formatCurrency(minimum)}.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(creator.id, amount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That bid couldn't be placed. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={sheetRef}>
        <h2 className="sheet__title" id={titleId}>
          Outbid {creator.handle}
        </h2>
        <p className="sheet__sub">
          Currently #{creator.rank} {mode === "today" ? "today" : "all-time"}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="sheet__facts">
            <div className="fact">
              <div className="fact__label">Current bid</div>
              <div className="fact__value">{formatCurrency(creator.value)}</div>
            </div>
            <div className="fact">
              <div className="fact__label">Minimum bid</div>
              <div className="fact__value">{formatCurrency(minimum)}</div>
            </div>
          </div>

          <label className="sheet__label" htmlFor={inputId}>
            Your bid
          </label>
          <div className="sheet__input-wrap">
            <span aria-hidden="true">$</span>
            <input
              id={inputId}
              ref={inputRef}
              className="field sheet__input"
              type="number"
              inputMode="numeric"
              min={minimum}
              step={1}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              aria-invalid={error !== null}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
          </div>
          {error && (
            <p className="sheet__error" id={`${inputId}-error`} role="alert">
              {error}
            </p>
          )}

          <p className="sheet__demo">
            {SITE_MODE === "demo" ? (
              <>
                <strong>Demo mode.</strong> No real payment will be charged, and your bid is applied to this listing.
              </>
            ) : (
              <>
                {SITE_MODE === "test" && <strong>Test mode. </strong>}
                You pay the difference,{" "}
                <strong>{formatCurrency(Math.max(Math.floor(Number(amountText)) - creator.value, 0) || 0)}</strong>, at
                secure checkout. It is added to this listing once the payment is confirmed.
              </>
            )}
          </p>

          <div className="sheet__actions">
            <button type="button" className="btn btn--ghost" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {SITE_MODE === "demo" ? "Outbid" : submitting ? "Opening checkout…" : "Continue to payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
