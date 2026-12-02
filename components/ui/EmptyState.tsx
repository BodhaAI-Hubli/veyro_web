import type { ReactNode } from "react";
import { Compass, Search } from "lucide-react";
import Button from "./Button";

export interface EmptyStateProps {
  title?: string;
  message?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

/** Reusable empty-state surface card with optional reset/retry button. */
export default function EmptyState({
  title = "Nothing here yet",
  message = "Check back later or adjust your filters.",
  icon,
  actionLabel = "Clear filters",
  onAction,
}: EmptyStateProps) {
  const fallbackIcon = title.toLowerCase().includes("load") ? (
    <Compass size={24} className="text-veyro-muted" aria-hidden="true" />
  ) : (
    <Search size={24} className="text-veyro-muted" aria-hidden="true" />
  );

  return (
    <div className="rounded-card border border-white/[0.07] bg-veyro-surface-alt px-5 py-14 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-pill bg-veyro-surface">
        {icon ?? fallbackIcon}
      </div>

      <h3 className="mt-4 font-semibold text-white">{title}</h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-veyro-muted">
        {message}
      </p>

      {onAction && (
        <Button
          variant="secondary"
          size="md"
          onClick={onAction}
          className="mt-5 border-transparent"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
