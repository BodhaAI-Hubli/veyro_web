import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Settings } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";

export const metadata: Metadata = {
  title: "Settings · Creator Studio · VEYRO",
  description: "Basic account, channel customization, and policy links for VEYRO creators.",
};

export default function StudioSettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-muted">
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Studio Basics</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Settings</h1>
        <p className="mt-0.5 text-sm text-veyro-muted">
          Manage your channel profile, sign-in account, and policies.
        </p>
      </header>

      <section className="divide-y divide-slate-800 rounded-card border border-slate-800 bg-veyro-surface">
        <Link
          href="/studio/customization"
          className="flex min-h-14 items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
        >
          <div>
            <p className="text-sm font-semibold text-white">
              Channel customization &amp; defaults
            </p>
            <p className="mt-0.5 text-xs text-veyro-muted">
              Name, handle, avatar, banner, Hubli-Dharwad area, primary
              category, and featured video.
            </p>
          </div>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-veyro-muted"
            aria-hidden="true"
          />
        </Link>

        <Link
          href="/profile"
          className="flex min-h-14 items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
        >
          <div>
            <p className="text-sm font-semibold text-white">
              Account &amp; sign-in security
            </p>
            <p className="mt-0.5 text-xs text-veyro-muted">
              Manage your email, password, and active sessions via Clerk.
            </p>
          </div>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-veyro-muted"
            aria-hidden="true"
          />
        </Link>

        <Link
          href="/history"
          className="flex min-h-14 items-center justify-between gap-4 px-5 py-4 transition hover:bg-white/[0.03]"
        >
          <div>
            <p className="text-sm font-semibold text-white">Watch history</p>
            <p className="mt-0.5 text-xs text-veyro-muted">
              Pause or clear your personal viewing history.
            </p>
          </div>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-veyro-muted"
            aria-hidden="true"
          />
        </Link>
      </section>

      <section className="space-y-3 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <h2 className="text-sm font-semibold text-white">
          Policies &amp; creator guidelines
        </h2>
        <div className="flex flex-wrap gap-2">
          {BRAND_CONFIG.policyLinks.map((policy) => (
            <Link
              key={policy.href}
              href={policy.href}
              className="inline-flex min-h-9 items-center rounded-pill border border-white/10 bg-veyro-bg px-3.5 text-xs font-medium text-veyro-secondary transition hover:border-white/25 hover:text-white"
            >
              {policy.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-2 rounded-card border border-slate-800 bg-veyro-surface p-5 text-xs text-veyro-muted">
        <h2 className="text-sm font-semibold text-white">Account deletion</h2>
        <p className="leading-5">
          To permanently delete your account, channel, and uploaded media, email{" "}
          <span className="font-medium text-white">
            {BRAND_CONFIG.supportEmail}
          </span>{" "}
          from your registered address. (Self-serve deletion is not available
          yet.)
        </p>
      </section>
    </div>
  );
}
