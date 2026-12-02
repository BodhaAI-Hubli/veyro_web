"use client";

import { useEffect, useId, type ReactNode } from "react";
import { X } from "lucide-react";
import IconButton from "./IconButton";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  disableClose?: boolean;
  children: ReactNode;
}

/** Accessible dialog overlay with Escape-key and backdrop dismissal. */
export default function Modal({
  open,
  onClose,
  title,
  description,
  disableClose = false,
  children,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !disableClose) {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, disableClose, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-3 sm:items-center"
      onClick={() => {
        if (!disableClose) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-sm rounded-card border border-slate-700 bg-veyro-surface p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-bold text-white">
            {title}
          </h2>

          <IconButton
            aria-label="Close dialog"
            variant="subtle"
            size="sm"
            disabled={disableClose}
            onClick={onClose}
          >
            <X size={19} />
          </IconButton>
        </div>

        {description && (
          <p className="text-sm leading-6 text-veyro-muted">{description}</p>
        )}

        {children}
      </section>
    </div>
  );
}
