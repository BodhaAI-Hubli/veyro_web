"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Menu, Search, X } from "lucide-react";
import { IconButton } from "@/components/ui";
import { isOverlaySidebarRoute } from "./nav-utils";

import HeaderSearch from "./HeaderSearch";
import MobileSearchBar from "./MobileSearchBar";
import CreateMenu from "./CreateMenu";
import NotificationsMenu from "./NotificationsMenu";
import ProfileMenu from "./ProfileMenu";

export default function Header() {
  const pathname = usePathname();
  const overlaySidebarOnly = isOverlaySidebarRoute(pathname);
  const { isLoaded, isSignedIn } = useUser();

  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [overlayDrawerOpen, setOverlayDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    function handleDesktopState(event: Event) {
      const detail = (event as CustomEvent<{ collapsed?: boolean }>).detail;
      if (typeof detail?.collapsed === "boolean") {
        setDesktopSidebarCollapsed(detail.collapsed);
      }
    }

    function handleOverlayDrawerState(event: Event) {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") {
        setOverlayDrawerOpen(detail.open);
      }
    }

    window.addEventListener("veyro:desktop-sidebar-state", handleDesktopState);
    window.addEventListener(
      "veyro:overlay-drawer-state",
      handleOverlayDrawerState,
    );

    return () => {
      window.removeEventListener(
        "veyro:desktop-sidebar-state",
        handleDesktopState,
      );
      window.removeEventListener(
        "veyro:overlay-drawer-state",
        handleOverlayDrawerState,
      );
    };
  }, []);

  function toggleDesktopSidebar() {
    window.dispatchEvent(new CustomEvent("veyro:desktop-sidebar-toggle"));
  }

  function toggleOverlayDrawer() {
    window.dispatchEvent(new CustomEvent("veyro:overlay-drawer-toggle"));
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-veyro-bg pt-[env(safe-area-inset-top)] text-white">
      <div className="grid h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 lg:h-header lg:grid-cols-[200px_minmax(0,1fr)_auto] lg:gap-4">
        {/* Logo (desktop-only sidebar / watch overlay toggle; no hamburger below lg) */}
        <div className="flex min-w-0 items-center gap-3">
          {overlaySidebarOnly ? (
            <div className="hidden shrink-0 lg:flex">
              <IconButton
                onClick={toggleOverlayDrawer}
                aria-label={
                  overlayDrawerOpen
                    ? "Close navigation menu"
                    : "Open navigation menu"
                }
                aria-expanded={overlayDrawerOpen}
                aria-controls="veyro-nav-drawer"
                variant="ghost"
                className="text-white"
              >
                <Menu size={23} />
              </IconButton>
            </div>
          ) : (
            <div className="hidden shrink-0 lg:flex">
              <IconButton
                onClick={toggleDesktopSidebar}
                aria-label={
                  desktopSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                }
                aria-expanded={!desktopSidebarCollapsed}
                variant="ghost"
                className="text-white"
              >
                <Menu size={23} />
              </IconButton>
            </div>
          )}

          <Link
            href="/"
            aria-label="VEYRO home"
            className="min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <Image
              src="/images/logo.png"
              alt="VEYRO"
              width={145}
              height={42}
              preload
              className="h-auto max-h-9 w-auto max-w-[120px] object-contain sm:max-w-[140px] lg:max-h-10 lg:max-w-[145px]"
            />
          </Link>
        </div>

        {/* Desktop search */}
        <div className="hidden min-w-0 lg:block">
          <HeaderSearch />
        </div>

        {/* Actions */}
        <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-2 lg:gap-3">
          {/* Below lg: Notifications (or compact Sign in when signed out) + Search */}
          <div className="flex items-center gap-1 lg:hidden">
            {!isLoaded ? (
              <span
                aria-hidden="true"
                className="h-11 w-11 shrink-0 rounded-pill bg-veyro-surface/60"
              />
            ) : isSignedIn ? (
              <NotificationsMenu />
            ) : (
              <Link
                href="/sign-in"
                className="inline-flex h-11 min-h-11 shrink-0 items-center justify-center rounded-pill border border-veyro-coral/50 bg-veyro-coral/15 px-3.5 text-xs font-semibold text-white transition hover:bg-veyro-coral/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileSearchOpen((value) => !value)}
              aria-label={mobileSearchOpen ? "Close search" : "Open search"}
              aria-expanded={mobileSearchOpen}
              className="inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill text-white transition hover:bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {mobileSearchOpen ? (
                <X size={21} aria-hidden="true" />
              ) : (
                <Search size={21} aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Desktop actions (district pill and language toggle removed at all widths) */}
          <div className="hidden shrink-0 lg:block">
            <CreateMenu />
          </div>

          <div className="hidden shrink-0 lg:block">
            {isLoaded && isSignedIn ? <NotificationsMenu /> : null}
          </div>

          <div className="hidden shrink-0 lg:block">
            <ProfileMenu />
          </div>
        </div>
      </div>

      {/* Full-width mobile & tablet search overlay */}
      {mobileSearchOpen && (
        <div className="absolute inset-x-0 top-0 z-50 border-b border-white/10 bg-veyro-bg px-3 pb-2.5 pt-[calc(0.5rem+env(safe-area-inset-top))] shadow-xl lg:hidden">
          <MobileSearchBar onClose={() => setMobileSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}
