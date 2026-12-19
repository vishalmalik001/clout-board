import { Link } from "react-router-dom";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { EmptyState } from "../components/EmptyState";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <main id="main" className="page">
      <EmptyState
        as="h1"
        title="We couldn't find that page"
        description="The link may be wrong or the page may have moved."
        action={
          <Link to="/" className="btn btn--primary">
            Back to the leaderboard
          </Link>
        }
      />
    </main>
  );
}
