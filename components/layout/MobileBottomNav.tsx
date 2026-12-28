"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  Home,
  Compass,
  Clapperboard,
  Plus,
  CircleUserRound,
  X,
  Upload,
  ChevronRight,
} from "lucide-react";
import { Avatar } from "@/components/ui";
import {
  getMobileBottomNavVisibility,
  isSidebarLinkActive,
} from "./nav-utils";

const navItems = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Create", href: "#create", icon: Plus },
  { label: "Explore", href: "/explore", icon: Compass },
  { label: "You", href: "/you", icon: CircleUserRound },
] as const;

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn, user } = useUser();
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (!createOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCreateOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [createOpen]);

  if (getMobileBottomNavVisibility(pathname) === "hidden") {
    return null;
  }

  return (
    <>
      {/* Create bottom sheet */}
      {createOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close create menu"
            onClick={() => setCreateOpen(false)}
            className="absolute inset-0 bg-black/75"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create on VEYRO"
            className="absolute inset-x-0 bottom-0 rounded-t-card border-t border-white/10 bg-veyro-surface px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-white">Create on VEYRO</h2>
                <p className="mt-0.5 text-xs text-veyro-muted">
                  Share something with your audience
                </p>
              </div>

              <button
                type="button"
                aria-label="Close create menu"
                onClick={() => setCreateOpen(false)}
                className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <Link
                href="/studio/upload"
                onClick={() => setCreateOpen(false)}
                className="flex min-h-14 items-center gap-3 rounded-control p-3 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-veyro-coral text-white">
                  <Upload size={22} aria-hidden="true" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-white">
                    Upload video
                  </span>
                  <span className="mt-0.5 block text-xs text-veyro-muted">
                    Upload a video for viewers
                  </span>
                </span>

                <ChevronRight
                  size={18}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/studio/upload?mode=short"
                onClick={() => setCreateOpen(false)}
                className="flex min-h-14 items-center gap-3 rounded-control p-3 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-veyro-bg text-veyro-coral">
                  <Clapperboard size={22} aria-hidden="true" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-white">
                    Create Short
                  </span>
                  <span className="mt-0.5 block text-xs text-veyro-muted">
                    Vertical or square clip up to 60s
                  </span>
                </span>

                <ChevronRight
                  size={18}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Fixed bottom navigation (5 items, safe-area aware, no blur) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.08] bg-veyro-bg pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;

            if (item.label === "Create") {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setCreateOpen((value) => !value)}
                  aria-label="Create content"
                  aria-expanded={createOpen}
                  className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 text-veyro-secondary transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <span className="flex h-9 w-12 items-center justify-center rounded-pill bg-veyro-coral text-white">
                    {createOpen ? (
                      <X size={22} aria-hidden="true" />
                    ) : (
                      <Plus size={24} aria-hidden="true" />
                    )}
                  </span>

                  <span className="text-[10px] font-medium leading-none">
                    Create
                  </span>
                </button>
              );
            }

            const active =
              item.href === "/you"
                ? isSidebarLinkActive(pathname, "/you") ||
                  isSidebarLinkActive(pathname, "/profile")
                : isSidebarLinkActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  active
                    ? "text-veyro-coral"
                    : "text-veyro-muted hover:text-white"
                }`}
              >
                {item.label === "You" && isLoaded && isSignedIn && user?.imageUrl ? (
                  <Avatar
                    src={user.imageUrl}
                    alt="Your profile"
                    size="xs"
                    ring={active}
                  />
                ) : (
                  <Icon
                    size={22}
                    strokeWidth={active ? 2.4 : 1.8}
                    aria-hidden="true"
                  />
                )}

                <span className="max-w-full truncate px-1 text-[10px] font-medium leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
