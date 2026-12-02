import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-veyro-bg px-4 text-white">
      <section className="w-full max-w-md rounded-card border border-white/[0.08] bg-veyro-surface p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-pill bg-veyro-coral/15 text-veyro-gold">
          <Compass size={26} aria-hidden="true" />
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-veyro-coral">
          404 · Not Found
        </p>

        <h1 className="mt-2 text-2xl font-bold text-white">Page not found</h1>

        <p className="mt-2 text-sm leading-6 text-veyro-muted">
          The page or video you are looking for does not exist or may have been
          moved.
        </p>

        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-control bg-gradient-to-r from-veyro-coral to-veyro-gold px-6 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          Back to VEYRO
        </Link>
      </section>
    </main>
  );
}
