import Link from "next/link";
import { CircleUserRound } from "lucide-react";
import {
  YouPolicyLinksSection,
  YouPreferencesSection,
} from "./YouControls";

export default function YouSignedOutView() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <section className="rounded-card border border-white/[0.08] bg-veyro-surface p-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-pill bg-veyro-coral/15 text-veyro-coral">
          <CircleUserRound size={30} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-white">Welcome to VEYRO</h1>
        <p className="mt-1.5 text-sm text-veyro-muted">
          Sign in to access your watch history, Watch later, liked videos, and
          subscriptions.
        </p>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/sign-in?redirect_url=%2Fyou"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-pill bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up?redirect_url=%2Fyou"
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-pill border border-white/15 bg-veyro-bg px-5 text-sm font-semibold text-white transition hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Sign up
          </Link>
        </div>
      </section>

      <YouPreferencesSection />
      <YouPolicyLinksSection />
    </div>
  );
}
