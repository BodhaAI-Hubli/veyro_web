import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Footer from "@/components/layout/Footer";
import { BRAND_CONFIG } from "@/config/brand";

export interface PolicyTocItem {
  id: string;
  label: string;
}

interface PolicyPageShellProps {
  title: string;
  summary: string;
  toc: readonly PolicyTocItem[];
  children: ReactNode;
}

export default function PolicyPageShell({
  title,
  summary,
  toc,
  children,
}: PolicyPageShellProps) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-16 text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar
          subscriptionsSlot={
            <Suspense fallback={null}>
              <SidebarSubscriptions />
            </Suspense>
          }
          watchLaterBadgeSlot={
            <Suspense fallback={null}>
              <SidebarWatchLaterCount />
            </Suspense>
          }
        />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-control px-2 py-1 text-xs font-medium text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to {BRAND_CONFIG.name}
            </Link>

            <header className="mt-4 border-b border-slate-800 pb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-veyro-coral">
                {BRAND_CONFIG.name} Policies
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {title}
              </h1>
              <p className="mt-3 text-sm leading-6 text-veyro-secondary sm:text-base">
                {summary}
              </p>
              <p className="mt-3 text-xs text-veyro-muted">
                Last updated: {BRAND_CONFIG.policyLastUpdated}
              </p>
            </header>

            {toc.length > 0 && (
              <nav
                aria-label="Table of contents"
                className="mt-6 rounded-card border border-slate-800 bg-veyro-surface p-5"
              >
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-veyro-muted">
                  Contents
                </h2>
                <ol className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  {toc.map((item, index) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="inline-flex items-baseline gap-2 rounded-sm text-veyro-secondary transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                      >
                        <span className="text-xs font-semibold text-veyro-muted">
                          {index + 1}.
                        </span>
                        <span>{item.label}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <div className="mt-8 space-y-8 text-sm leading-7 text-veyro-secondary sm:text-base">
              {children}
            </div>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
