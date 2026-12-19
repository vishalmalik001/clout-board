import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { RankedCreator } from "../types";
import { useDialog } from "../hooks/useDialog";
import { Avatar } from "./Avatar";
import { EmptyState } from "./EmptyState";
import { PlatformBadge } from "./PlatformBadge";
import { audienceLabel, formatCurrency } from "../utils/format";

interface SearchOverlayProps {
  open: boolean;
  query: string;
  results: RankedCreator[];
  onQueryChange: (q: string) => void;
  onClose: () => void;
}

export function SearchOverlay({ open, query, results, onQueryChange, onClose }: SearchOverlayProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const listId = useId();

  useDialog(open, onClose, panelRef, inputRef);

  // Whenever results change, start from the top again.
  useEffect(() => {
    setActiveIndex(0);
  }, [results]);

  // Keep the highlighted result visible while arrowing through a long list.
  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open, listId]);

  if (!open) return null;

  function choose(creator: RankedCreator) {
    onClose();
    navigate(`/c/${creator.id}`);
  }

  function onInputKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      const target = results[activeIndex];
      if (target) {
        e.preventDefault();
        choose(target);
      }
    }
  }

  return (
    <div
      className="overlay search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="search__panel" role="dialog" aria-modal="true" aria-label="Search creators" ref={panelRef}>
        <div className="search__bar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            className="search__input"
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results.length > 0 ? `${listId}-${activeIndex}` : undefined}
            aria-autocomplete="list"
            aria-label="Search by handle, platform or category"
            placeholder="Search a creator, platform or category"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={onInputKeyDown}
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {results.length === 0 ? (
          <div className="search__list">
            <EmptyState compact title={`No creators match "${query}"`} description="Try a handle, platform or category." />
          </div>
        ) : (
          <ul className="search__list" id={listId} role="listbox" aria-label="Creators">
            {query.trim() === "" && (
              <li className="search__label" role="presentation">
                Top creators
              </li>
            )}
            {results.map((r, i) => (
              <li
                key={r.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                className={`result${i === activeIndex ? " is-active" : ""}`}
                onMouseMove={() => setActiveIndex(i)}
                onClick={() => choose(r)}
              >
                <Avatar handle={r.handle} size={36} />
                <div>
                  <div className="result__name">
                    <span>{r.handle}</span>
                    <PlatformBadge platform={r.platform} />
                  </div>
                  <div className="result__meta">
                    {audienceLabel(r)} · {r.category}
                  </div>
                </div>
                <div className="result__rank">
                  #{r.rank}
                  <small>{formatCurrency(r.value)}</small>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="search__foot" aria-hidden="true">
          <span>↑↓ to navigate</span>
          <span>↵ to open</span>
          <span>esc to close</span>
        </div>
      </div>
    </div>
  );
}
