"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Clapperboard,
  Compass,
  History,
  ListVideo,
  Clock,
  ThumbsUp,
  Video,
  Upload,
  ChevronDown,
  ChevronRight,
  Flame,
  Sprout,
  Cpu,
  Rocket,
  Languages,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { IconButton } from "@/components/ui";
import { isSidebarLinkActive } from "./nav-utils";

type NavItem = {
  label: string;
  href: string;
  icon: typeof Home;
};

const mainItems: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Subscriptions", href: "/subscriptions", icon: ListVideo },
  { label: "Explore", href: "/explore", icon: Compass },
];

const libraryItems: NavItem[] = [
  { label: "History", href: "/history", icon: History },
  { label: "Playlists", href: "/playlists", icon: ListVideo },
  { label: "Your videos", href: "/studio/videos", icon: Video },
  { label: "Watch later", href: "/watch-later", icon: Clock },
  { label: "Liked videos", href: "/liked", icon: ThumbsUp },
];

const regionalItems: NavItem[] = [
  { label: "Kannada Hub", href: "/explore?language=kn", icon: Languages },
  { label: "Hindi", href: "/explore?language=hi", icon: Flame },
  { label: "AgriTech", href: "/explore?category=agritech", icon: Sprout },
  { label: "Hardware & IoT", href: "/explore?category=iot", icon: Cpu },
  { label: "D2C Startups", href: "/explore?category=d2c", icon: Rocket },
];

function SectionHeading({
  children,
  collapsed,
}: {
  children: string;
  collapsed: boolean;
}) {
  if (collapsed) return null;

  return (
    <h2 className="px-3 pb-2 pt-5 text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">
      {children}
    </h2>
  );
}

function NavigationLink({
  item,
  collapsed,
  active,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={`group flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
        active
          ? "border border-white/10 bg-veyro-surface font-semibold text-white"
          : "text-slate-300 hover:bg-veyro-surface hover:text-white"
      }`}
    >
      <Icon
        size={20}
        strokeWidth={active ? 2.2 : 1.8}
        className={`shrink-0 transition ${
          active ? "text-veyro-coral" : "group-hover:text-veyro-gold"
        }`}
      />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [regionalOpen, setRegionalOpen] = useState(true);

  useEffect(() => {
    function handleDesktopToggle() {
      setCollapsed((value) => !value);
    }

    function handleMobileToggle() {
      setMobileOpen((value) => !value);
    }

    window.addEventListener(
      "veyro:desktop-sidebar-toggle",
      handleDesktopToggle,
    );
    window.addEventListener("veyro:mobile-drawer-toggle", handleMobileToggle);

    return () => {
      window.removeEventListener(
        "veyro:desktop-sidebar-toggle",
        handleDesktopToggle,
      );
      window.removeEventListener(
        "veyro:mobile-drawer-toggle",
        handleMobileToggle,
      );
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("veyro:desktop-sidebar-state", {
        detail: { collapsed },
      }),
    );
  }, [collapsed]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("veyro:mobile-drawer-state", {
        detail: { open: mobileOpen },
      }),
    );

    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  function closeMobile() {
    setMobileOpen(false);
  }

  function renderNavigation(isCollapsed: boolean, onNavigate?: () => void) {
    return (
      <>
        <div className="space-y-1">
          {mainItems.map((item) => (
            <NavigationLink
              key={item.label}
              item={item}
              collapsed={isCollapsed}
              active={isSidebarLinkActive(pathname, item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="my-4 border-t border-slate-800" />

        <SectionHeading collapsed={isCollapsed}>You</SectionHeading>

        <div className="space-y-1">
          {libraryItems.map((item) => (
            <NavigationLink
              key={item.label}
              item={item}
              collapsed={isCollapsed}
              active={isSidebarLinkActive(pathname, item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        <div className="my-4 border-t border-slate-800" />

        <SectionHeading collapsed={isCollapsed}>Creator tools</SectionHeading>

        <div className="space-y-1">
          <NavigationLink
            item={{ label: "Creator Studio", href: "/studio", icon: Video }}
            collapsed={isCollapsed}
            active={isSidebarLinkActive(pathname, "/studio")}
            onNavigate={onNavigate}
          />
          <NavigationLink
            item={{
              label: "Upload video",
              href: "/studio/upload",
              icon: Upload,
            }}
            collapsed={isCollapsed}
            active={isSidebarLinkActive(pathname, "/studio/upload")}
            onNavigate={onNavigate}
          />
        </div>

        <div className="my-4 border-t border-slate-800" />

        <div className="flex items-center justify-between px-3">
          <SectionHeading collapsed={isCollapsed}>Discover</SectionHeading>

          {!isCollapsed && (
            <button
              type="button"
              aria-label="Toggle regional categories"
              onClick={() => setRegionalOpen((value) => !value)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {regionalOpen ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>
          )}
        </div>

        {(isCollapsed || regionalOpen) && (
          <div className="space-y-1">
            {regionalItems.map((item) => (
              <NavigationLink
                key={item.label}
                item={item}
                collapsed={isCollapsed}
                active={isSidebarLinkActive(pathname, item.href)}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}

        {!isCollapsed && (
          <div className="mx-2 mb-4 mt-6 rounded-control border border-slate-800 bg-gradient-to-br from-veyro-surface to-veyro-bg p-3">
            <p className="text-sm font-semibold text-white">
              Made for creators
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Watch. Create. Belong.
            </p>
            <div className="mt-3 h-1 overflow-hidden rounded-pill bg-slate-700">
              <div className="h-full w-2/3 rounded-pill bg-gradient-to-r from-veyro-coral to-veyro-gold" />
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-header hidden h-[calc(100vh-4rem)] shrink-0 overflow-y-auto border-r border-slate-800 bg-veyro-bg px-2 pb-5 transition-[width] duration-200 lg:block ${
          collapsed ? "w-sidebar-collapsed" : "w-sidebar"
        }`}
      >
        <div className="flex items-center justify-end py-2">
          <IconButton
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
            size="sm"
            variant="ghost"
            className="text-slate-400 hover:bg-veyro-surface"
          >
            {collapsed ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
          </IconButton>
        </div>

        {renderNavigation(collapsed)}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeMobile}
            className="absolute inset-0 bg-black/60"
          />

          <aside className="absolute bottom-0 left-0 top-0 w-[min(82vw,300px)] overflow-y-auto border-r border-slate-700 bg-veyro-bg px-3 pb-6 pt-3 shadow-2xl">
            <div className="mb-4 flex h-12 items-center justify-between border-b border-slate-800 px-1 pb-3">
              <span className="text-lg font-bold tracking-wide text-white">
                VEY<span className="text-veyro-coral">R</span>O
              </span>

              <IconButton
                aria-label="Close navigation"
                onClick={closeMobile}
                variant="ghost"
                className="text-slate-300 hover:bg-veyro-surface"
              >
                <X size={21} />
              </IconButton>
            </div>

            {renderNavigation(false, closeMobile)}
          </aside>
        </div>
      )}
    </>
  );
}
