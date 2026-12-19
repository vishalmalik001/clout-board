import { useEffect } from "react";
import { api } from "../api";

const KEY = "cloutboard.visit";

/** Counts this visitor once per UTC day (the server also de-duplicates). Nothing is sent in demo mode. */
export function useVisitPing(): void {
  useEffect(() => {
    if (!api.recordVisit) return;
    const today = new Date().toISOString().slice(0, 10);
    try {
      if (window.localStorage.getItem(KEY) === today) return;
    } catch {
      // Storage unavailable: still count; the server de-duplicates per day.
    }
    api
      .recordVisit()
      .then(() => {
        try {
          window.localStorage.setItem(KEY, today);
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Counting is best-effort.
      });
  }, []);
}
