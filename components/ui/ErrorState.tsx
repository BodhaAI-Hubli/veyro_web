import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "./Button";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: ReactNode;
}

/** Reusable error fallback card used by route error boundaries and sections. */
export default function ErrorState({
  title = "Something went wrong",
  message = "An unexpected error occurred while loading this page.",
  onRetry,
  retryLabel = "Try again",
  action,
}: ErrorStateProps) {
  return (
    <section
      role="alert"
      className="mx-auto w-full max-w-md rounded-card border border-rose-500/25 bg-veyro-surface p-6 text-center shadow-2xl"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-rose-500/15 text-veyro-coral">
        <AlertTriangle size={22} aria-hidden="true" />
      </div>

      <h2 className="mt-4 text-lg font-bold text-white">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-veyro-muted">{message}</p>

      {(onRetry || action) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <Button variant="primary" size="md" onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
          {action}
        </div>
      )}
    </section>
  );
}
