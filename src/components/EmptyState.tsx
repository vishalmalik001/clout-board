import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
  /** Use "h1" when the state is the main content of a page. */
  as?: "p" | "h1";
}

export function EmptyState({ title, description, action, compact = false, as: Title = "p" }: EmptyStateProps) {
  return (
    <div className={`state${compact ? " state--compact" : ""}`}>
      <Title className="state__title">{title}</Title>
      {description && <p className="state__text">{description}</p>}
      {action}
    </div>
  );
}
