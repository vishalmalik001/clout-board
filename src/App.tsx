import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { SearchOverlay } from "./components/SearchOverlay";
import { BoardPage } from "./pages/BoardPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { AboutPage } from "./pages/AboutPage";
import { RulesPage } from "./pages/RulesPage";
import { CreatorProfilePage } from "./pages/CreatorProfilePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { CheckoutReturnPage } from "./pages/CheckoutReturnPage";
import { useVisitPing } from "./hooks/useVisitPing";
import { useSearch } from "./hooks/useSearch";

function AppShell() {
  const { open, query, setQuery, results, openSearch, closeSearch } = useSearch();
  const { pathname } = useLocation();
  useVisitPing();

  // Start each page at the top (but not when only filters in the query string change).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // "/" opens search from anywhere that isn't a text field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName ?? "";
      if (["INPUT", "SELECT", "TEXTAREA"].includes(tag) || el?.isContentEditable) return;
      e.preventDefault();
      openSearch();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openSearch]);

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header onSearchClick={openSearch} />
      <Routes>
        <Route path="/" element={<BoardPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/c/:id" element={<CreatorProfilePage />} />
        <Route path="/checkout/return" element={<CheckoutReturnPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Footer />
      <SearchOverlay open={open} query={query} results={results} onQueryChange={setQuery} onClose={closeSearch} />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
