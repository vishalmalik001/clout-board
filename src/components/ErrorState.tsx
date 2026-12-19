interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
  /** Use "h1" when the error is the main content of a page. */
  as?: "p" | "h1";
}

/** Deliberately generic: never surfaces technical details to the user. */
export function ErrorState({ message = "Something went wrong.", onRetry, as: Title = "p" }: ErrorStateProps) {
  return (
    <div className="state state--error" role="alert">
      <Title className="state__title">{message}</Title>
      <p className="state__text">Check your connection and try again.</p>
      {onRetry && (
        <button type="button" className="btn btn--ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
