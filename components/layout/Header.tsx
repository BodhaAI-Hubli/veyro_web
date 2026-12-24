"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { IconButton } from "@/components/ui";
import { isOverlaySidebarRoute } from "./nav-utils";

import HeaderSearch from "./HeaderSearch";
import MobileSearchBar from "./MobileSearchBar";
import CreateMenu from "./CreateMenu";
import NotificationsMenu from "./NotificationsMenu";
import ProfileMenu from "./ProfileMenu";
import HeaderRegionChip from "@/components/local/HeaderRegionChip";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_CHANGE_EVENT,
  SUPPORTED_LANGUAGES,
  buildLanguageCookie,
  parseLanguageCookie,
} from "./language";

function subscribeLanguage(onStoreChange: () => void) {
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onStoreChange);
  return () => window.removeEventListener(LANGUAGE_CHANGE_EVENT, onStoreChange);
}

function getClientLanguage() {
  return parseLanguageCookie(document.cookie);
}

function getServerLanguage() {
  return DEFAULT_LANGUAGE;
}

export default function Header() {
  const pathname = usePathname();
  const overlaySidebarOnly = isOverlaySidebarRoute(pathname);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const selectedLanguage = useSyncExternalStore(
    subscribeLanguage,
    getClientLanguage,
    getServerLanguage,
  );

  useEffect(() => {
    function handleDesktopState(event: Event) {
      const detail = (event as CustomEvent<{ collapsed?: boolean }>).detail;
      if (typeof detail?.collapsed === "boolean") {
        setDesktopSidebarCollapsed(detail.collapsed);
      }
    }

    function handleMobileState(event: Event) {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") {
        setMobileDrawerOpen(detail.open);
      }
    }

    window.addEventListener("veyro:desktop-sidebar-state", handleDesktopState);
    window.addEventListener("veyro:mobile-drawer-state", handleMobileState);

    return () => {
      window.removeEventListener(
        "veyro:desktop-sidebar-state",
        handleDesktopState,
      );
      window.removeEventListener("veyro:mobile-drawer-state", handleMobileState);
    };
  }, []);

  function toggleDesktopSidebar() {
    window.dispatchEvent(new CustomEvent("veyro:desktop-sidebar-toggle"));
  }

  function toggleMobileDrawer() {
    window.dispatchEvent(new CustomEvent("veyro:mobile-drawer-toggle"));
  }

  function handleLanguageChange(nextLanguage: string) {
    document.cookie = buildLanguageCookie(nextLanguage);
    window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT));
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#0B0F19]/95 text-white backdrop-blur-xl">
      <div className="grid h-header grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 lg:grid-cols-[200px_minmax(0,1fr)_auto] lg:gap-4">
        {/* Logo and navigation drawer / collapse toggles */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className={overlaySidebarOnly ? "shrink-0" : "shrink-0 lg:hidden"}>
            <IconButton
              onClick={toggleMobileDrawer}
              aria-label={
                mobileDrawerOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={mobileDrawerOpen}
              aria-controls="veyro-nav-drawer"
              variant="ghost"
              className="text-white"
            >
              <Menu size={23} />
            </IconButton>
          </div>

          {!overlaySidebarOnly && (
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
              className="h-auto max-h-10 w-auto max-w-[125px] object-contain sm:max-w-[145px]"
            />
          </Link>
        </div>

        {/* Desktop search */}
        <div className="hidden min-w-0 lg:block">
          <HeaderSearch />
        </div>

        {/* Actions */}
        <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-2 lg:gap-3">
          {/* Mobile & tablet search icon */}
          <div className="shrink-0 lg:hidden">
            <IconButton
              onClick={() => setMobileSearchOpen((value) => !value)}
              aria-label={mobileSearchOpen ? "Close search" : "Open search"}
              aria-expanded={mobileSearchOpen}
              variant="ghost"
              className="text-white"
            >
              {mobileSearchOpen ? <X size={21} /> : <Search size={21} />}
            </IconButton>
          </div>

          {/* Local Karnataka quick chip */}
          <HeaderRegionChip />

          {/* Borderless desktop language switcher (ಕನ್ನಡ / EN) */}
          <div className="hidden h-10 shrink-0 items-center gap-1 rounded-pill px-2.5 transition hover:bg-[#1E293B]/70 lg:flex">
            <select
              aria-label="Select language"
              value={selectedLanguage}
              onChange={(event) => handleLanguageChange(event.target.value)}
              className="cursor-pointer bg-transparent py-1.5 text-xs font-medium text-[#CBD5E1] outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-[#FF4757]"
            >
              {SUPPORTED_LANGUAGES.map((language) => (
                <option
                  key={language.code}
                  value={language.code}
                  className="bg-[#1E293B] text-white"
                >
                  {language.code === "kn"
                    ? "ಕನ್ನಡ / EN"
                    : `${language.nativeLabel} / EN`}
                </option>
              ))}
            </select>
          </div>

          {/* Tablet and desktop create menu */}
          <div className="hidden shrink-0 md:block">
            <CreateMenu />
          </div>

          {/* Notifications: mobile, tablet, and desktop */}
          <div className="shrink-0">
            <NotificationsMenu />
          </div>

          {/* Tablet and desktop profile */}
          <div className="hidden shrink-0 md:block">
            <ProfileMenu />
          </div>
        </div>
      </div>

      {/* Mobile and tablet search row */}
      {mobileSearchOpen && (
        <div className="border-t border-slate-800 px-3 py-3 lg:hidden">
          <MobileSearchBar onClose={() => setMobileSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}
