"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, Search, X } from "lucide-react";
import { IconButton } from "@/components/ui";

import HeaderSearch from "./HeaderSearch";
import MobileSearchBar from "./MobileSearchBar";
import CreateMenu from "./CreateMenu";
import NotificationsMenu from "./NotificationsMenu";
import ProfileMenu from "./ProfileMenu";

export default function Header() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  function toggleSidebar() {
    const nextOpen = !sidebarOpen;
    setSidebarOpen(nextOpen);

    window.dispatchEvent(
      new CustomEvent("veyro:sidebar-toggle", {
        detail: { open: nextOpen },
      }),
    );
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-veyro-bg/95 text-white backdrop-blur-xl">
      <div className="grid h-header grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 lg:grid-cols-[200px_minmax(0,1fr)_auto] lg:gap-4">
        {/* Logo and desktop sidebar toggle */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <IconButton
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            aria-expanded={sidebarOpen}
            variant="ghost"
            className="hidden text-white lg:flex"
          >
            <Menu size={23} />
          </IconButton>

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
          {/* Mobile search icon */}
          <IconButton
            onClick={() => setMobileSearchOpen((value) => !value)}
            aria-label={mobileSearchOpen ? "Close search" : "Open search"}
            aria-expanded={mobileSearchOpen}
            variant="ghost"
            className="text-white lg:hidden"
          >
            {mobileSearchOpen ? <X size={21} /> : <Search size={21} />}
          </IconButton>

          {/* Desktop-only language selector */}
          <div className="hidden h-10 shrink-0 items-center gap-1 rounded-pill border border-slate-700 bg-veyro-surface px-2 lg:flex">
            <span className="text-sm text-veyro-gold" aria-hidden="true">
              文
            </span>
            <select
              aria-label="Select language"
              defaultValue="kn"
              className="w-[76px] cursor-pointer bg-transparent py-2 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
              <option value="en">English</option>
              <option value="ta">தமிழ்</option>
              <option value="te">తెలుగు</option>
              <option value="ml">മലയാളം</option>
              <option value="mr">मराठी</option>
            </select>
          </div>

          {/* Desktop-only create menu */}
          <div className="hidden shrink-0 lg:block">
            <CreateMenu />
          </div>

          {/* Notifications: mobile and desktop */}
          <div className="shrink-0">
            <NotificationsMenu />
          </div>

          {/* Desktop-only profile */}
          <div className="hidden shrink-0 lg:block">
            <ProfileMenu />
          </div>
        </div>
      </div>

      {/* Mobile search row */}
      {mobileSearchOpen && (
        <div className="border-t border-slate-800 px-3 py-3 lg:hidden">
          <MobileSearchBar onClose={() => setMobileSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}
