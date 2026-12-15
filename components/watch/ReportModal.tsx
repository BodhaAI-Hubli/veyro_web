"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Flag } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import {
  MAX_REPORT_NOTE_LENGTH,
  REPORT_REASONS,
  REPORT_REASON_LABELS,
  type ReportReason,
  type ReportTargetType,
} from "@/features/reports";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
}

export default function ReportModal({
  open,
  onClose,
  targetType,
  targetId,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("spam");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    onboardingUrl?: string;
  } | null>(null);

  function handleClose() {
    if (submitting) return;
    setSubmitted(false);
    setErrorState(null);
    setNote("");
    setReason("spam");
    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorState(null);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          note,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        onboardingUrl?: string;
      };

      if (!response.ok) {
        setErrorState({
          message: payload.error ?? "Could not submit report. Please try again.",
          onboardingUrl: payload.onboardingUrl,
        });
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setSubmitted(true);
    } catch {
      setErrorState({ message: "Network error while submitting report." });
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      disableClose={submitting}
      title={targetType === "video" ? "Report video" : "Report comment"}
      description="Your report stays private and helps keep VEYRO safe."
    >
      {submitted ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-control border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <span>
              Thank you. Our moderation team will review this report.
            </span>
          </div>
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-veyro-muted">
              Reason
            </legend>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {REPORT_REASONS.map((option) => (
                <label
                  key={option}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-control border px-3 py-2 text-xs transition ${
                    reason === option
                      ? "border-veyro-coral bg-veyro-coral/10 text-white"
                      : "border-slate-800 bg-veyro-bg text-veyro-secondary hover:border-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={option}
                    checked={reason === option}
                    onChange={() => setReason(option)}
                  />
                  <span>{REPORT_REASON_LABELS[option]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="report-note"
              className="mb-1.5 block text-xs font-medium text-veyro-muted"
            >
              Additional details (optional)
            </label>
            <textarea
              id="report-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={MAX_REPORT_NOTE_LENGTH}
              placeholder="Share any context that helps our review..."
              className="w-full resize-none rounded-control border border-slate-700 bg-veyro-bg px-3 py-2 text-xs text-white outline-none focus:border-veyro-coral"
            />
            <p className="mt-1 text-right text-[11px] text-veyro-muted">
              {note.length}/{MAX_REPORT_NOTE_LENGTH}
            </p>
          </div>

          {errorState && (
            <p role="alert" className="text-xs text-veyro-coral">
              {errorState.message}{" "}
              {errorState.onboardingUrl && (
                <Link
                  href={errorState.onboardingUrl}
                  className="font-semibold underline hover:text-white"
                >
                  Complete onboarding
                </Link>
              )}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              <Flag size={13} className="mr-1.5" aria-hidden="true" />
              {submitting ? "Submitting..." : "Submit report"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
