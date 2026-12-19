import { useCallback, useEffect, useState } from "react";
import type { RankedCreator } from "../types";
import { api } from "../api";

export interface UseSearchResult {
  open: boolean;
  query: string;
  setQuery: (q: string) => void;
  results: RankedCreator[];
  openSearch: () => void;
  closeSearch: () => void;
}

export function useSearch(): UseSearchResult {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RankedCreator[]>([]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api
      .searchCreators(query)
      .then((hits) => {
        if (!cancelled) setResults(hits);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, query]);

  const openSearch = useCallback(() => {
    setQuery("");
    setOpen(true);
  }, []);
  const closeSearch = useCallback(() => setOpen(false), []);

  return { open, query, setQuery, results, openSearch, closeSearch };
}
