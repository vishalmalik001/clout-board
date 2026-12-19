import { useEffect } from "react";

/** Sets "<title> · CloutBoard" — groundwork for per-creator SEO later. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · CloutBoard`;
  }, [title]);
}
