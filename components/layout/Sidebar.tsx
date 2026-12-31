"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Clapperboard,
  Compass,
  ListVideo,
  History,
  Clock,
  ThumbsUp,
  Video,
  Upload,
  CircleUserRound,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { IconButton } from "@/components/ui";
import {
  getDrawerScrimClassName,
  handleDrawerKeyDown,
  isOverlaySidebarRoute,
  isSidebarLinkActive,
  lockDocumentScrollWithoutShift,
  shouldUseDrawerScrimBlur,
} from "./nav-utils";

type NavItem = {
  label: string;
  href?: string;
  comingSoon?: boolean;
  icon: typeof Home;
};

const mainItems: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Explore", href: "/explore", icon: Compass },
  { label: "Subscriptions", href: "/subscriptions", icon: ListVideo },
];

const collapsedRailItems: (NavItem & { shortLabel: string })[] = [
  { label: "Home", shortLabel: "Home", href: "/", icon: Home },
  { label: "Shorts", shortLabel: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Explore", shortLabel: "Explore", href: "/explore", icon: Compass },
  {
    label: "Subscriptions",
    shortLabel: "Subscriptions",
    href: "/subscriptions",
    icon: ListVideo,
  },
  { label: "You", shortLabel: "You", href: "/you", icon: CircleUserRound },
];

const accountItems: NavItem[] = [
  { label: "History", href: "/history", icon: History },
  { label: "Watch later", href: "/library", icon: Clock },
  { label: "Liked videos", href: "/library/liked", icon: ThumbsUp },
  { label: "Your account", href: "/profile", icon: CircleUserRound },
  { label: "Your videos", href: "/studio/videos", icon: Video },
];

const creatorItems: NavItem[] = [
  { label: "Upload video", href: "/studio/upload", icon: Upload },
  { label: "Creator Studio", href: "/studio", icon: Video },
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
    <h2 className="px-3 pb-2 pt-5 text-xs font-semibold uppercase tracking-[0.15em] text-veyro-muted">
      {children}
    </h2>
  );
}

function NavigationLink({
  item,
  collapsed,
  active,
  badgeSlot,
  onNavigate,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
  badgeSlot?: ReactNode;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  if (item.comingSoon || !item.href) {
    return (
      <div
        aria-disabled="true"
        title={collapsed ? `${item.label} (Coming soon)` : undefined}
        className="flex min-h-11 cursor-default items-center gap-3 rounded-control px-3 py-2 text-sm text-slate-500"
      >
        <Icon size={20} strokeWidth={1.8} className="shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            <span className="shrink-0 rounded-pill border border-white/10 px-2 py-0.5 text-[10px] font-medium text-veyro-muted">
              Soon
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={`group flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
        active
          ? "border border-veyro-coral/25 bg-gradient-to-r from-veyro-coral/20 to-veyro-surface/80 font-semibold text-white"
          : "text-veyro-secondary hover:bg-veyro-surface/60 hover:text-white"
      }`}
    >
      <Icon
        size={20}
        strokeWidth={active ? 2.2 : 1.8}
        className={`shrink-0 transition ${
          active ? "text-veyro-coral" : "text-veyro-muted group-hover:text-veyro-gold"
        }`}
      />
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {badgeSlot}
        </>
      )}
    </Link>
  );
}

function SidebarNavigation({
  pathname,
  collapsed,
  subscriptionsSlot,
  watchLaterBadgeSlot,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  subscriptionsSlot?: ReactNode;
  watchLaterBadgeSlot?: ReactNode;
  onNavigate?: () => void;
}) {
  if (collapsed) {
    return (
      <div className="space-y-1.5">
        {collapsedRailItems.map((item) => {
          const Icon = item.icon;
          const active = item.href ? isSidebarLinkActive(pathname, item.href) : false;

          return (
            <Link
              key={item.label}
              href={item.href ?? "/"}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={item.label}
              className={`group flex flex-col items-center justify-center gap-1 rounded-control px-1 py-2.5 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                active
                  ? "bg-veyro-coral/15 font-semibold text-white"
                  : "text-veyro-secondary hover:bg-veyro-surface/60 hover:text-white"
              }`}
            >
              <Icon
                size={20}
                strokeWidth={active ? 2.2 : 1.8}
                className={`shrink-0 transition ${
                  active
                    ? "text-veyro-coral"
                    : "text-veyro-muted group-hover:text-veyro-gold"
                }`}
              />
              <span className="max-w-full truncate text-[10px] leading-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-1">
        {mainItems.map((item) => (
          <NavigationLink
            key={item.label}
            item={item}
            collapsed={collapsed}
            active={item.href ? isSidebarLinkActive(pathname, item.href) : false}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      {!collapsed && subscriptionsSlot}

      <div className="my-4 border-t border-slate-800" />

      <SectionHeading collapsed={collapsed}>You</SectionHeading>

      <div className="space-y-1">
        {accountItems.map((item) => (
          <NavigationLink
            key={item.label}
            item={item}
            collapsed={collapsed}
            active={item.href ? isSidebarLinkActive(pathname, item.href) : false}
            badgeSlot={item.href === "/library" ? watchLaterBadgeSlot : undefined}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <div className="my-4 border-t border-slate-800" />

      <SectionHeading collapsed={collapsed}>Creator tools</SectionHeading>

      <div className="space-y-1">
        {creatorItems.map((item) => (
          <NavigationLink
            key={item.label}
            item={item}
            collapsed={collapsed}
            active={item.href ? isSidebarLinkActive(pathname, item.href) : false}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      {!collapsed && (
        <div className="mx-2 mb-4 mt-6 rounded-control border border-white/[0.08] bg-gradient-to-br from-veyro-surface to-veyro-bg p-3">
          <p className="text-sm font-semibold text-white">Made for creators</p>
          <p className="mt-1 text-xs leading-5 text-veyro-muted">
            Watch. Create. Belong.
          </p>
          <div className="mt-3 h-1 overflow-hidden rounded-pill bg-white/10">
            <div className="h-full w-2/3 rounded-pill bg-gradient-to-r from-veyro-coral to-veyro-gold" />
          </div>
        </div>
      )}
    </>
  );
}

export default function Sidebar({
  subscriptionsSlot,
  watchLaterBadgeSlot,
  defaultCollapsed = false,
}: {
  subscriptionsSlot?: ReactNode;
  watchLaterBadgeSlot?: ReactNode;
  defaultCollapsed?: boolean;
} = {}) {
  const pathname = usePathname();
  const overlayOnly = isOverlaySidebarRoute(pathname);

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrimBlurEnabled, setScrimBlurEnabled] = useState(false);

  const drawerRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const prevPathnameRef = useRef(pathname);

  const closeDrawer = useCallback((restoreFocus = true) => {
    setDrawerOpen(false);
    if (restoreFocus) {
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected && typeof target.focus === "function") {
        queueMicrotask(() => target.focus());
      }
    } else {
      previousFocusRef.current = null;
    }
  }, []);

  useEffect(() => {
    function handleDesktopToggle() {
      setCollapsed((value) => !value);
    }

    function handleOverlayToggle() {
      if (!overlayOnly) return;
      setDrawerOpen((prev) => {
        const next = !prev;
        if (next) {
          previousFocusRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          setScrimBlurEnabled(shouldUseDrawerScrimBlur());
        } else {
          const target = previousFocusRef.current;
          previousFocusRef.current = null;
          if (target && target.isConnected) {
            queueMicrotask(() => target.focus());
          }
        }
        return next;
      });
    }

    window.addEventListener(
      "veyro:desktop-sidebar-toggle",
      handleDesktopToggle,
    );
    window.addEventListener("veyro:overlay-drawer-toggle", handleOverlayToggle);

    return () => {
      window.removeEventListener(
        "veyro:desktop-sidebar-toggle",
        handleDesktopToggle,
      );
      window.removeEventListener(
        "veyro:overlay-drawer-toggle",
        handleOverlayToggle,
      );
    };
  }, [overlayOnly]);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      queueMicrotask(() => closeDrawer(false));
    }
  }, [pathname, closeDrawer]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("veyro:desktop-sidebar-state", {
        detail: { collapsed },
      }),
    );
  }, [collapsed]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("veyro:overlay-drawer-state", {
        detail: { open: drawerOpen },
      }),
    );

    if (!drawerOpen) return;

    const unlockScroll = lockDocumentScrollWithoutShift();
    queueMicrotask(() => {
      const firstFocusable = drawerRef.current?.querySelector<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      firstFocusable?.focus();
    });

    function onKeyDown(event: KeyboardEvent) {
      const focusables = drawerRef.current
        ? Array.from(
            drawerRef.current.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];

      handleDrawerKeyDown(event, focusables, document.activeElement, () =>
        closeDrawer(true),
      );
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlockScroll();
    };
  }, [drawerOpen, closeDrawer]);

  const handleDrawerLinkClick = useCallback(() => {
    closeDrawer(false);
  }, [closeDrawer]);

  const handleScrimOrCloseClick = useCallback(() => {
    closeDrawer(true);
  }, [closeDrawer]);

  return (
    <>
      {/* Desktop sidebar: omitted completely on overlay-only routes (e.g. /watch/*) */}
      {!overlayOnly && (
        <aside
          aria-label="Primary sidebar"
          className={`sticky top-header hidden h-[calc(100vh-4rem)] shrink-0 overflow-y-auto border-r border-white/[0.08] bg-veyro-bg pb-5 transition-[width] duration-200 lg:block ${
            collapsed ? "w-[72px] px-1.5" : "w-sidebar px-2"
          }`}
        >
          <div
            className={`flex items-center pb-1 pt-2.5 ${
              collapsed ? "justify-center" : "justify-end px-1"
            }`}
          >
            <IconButton
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((value) => !value)}
              size="sm"
              variant="subtle"
              className="text-veyro-muted hover:bg-veyro-surface hover:text-white"
            >
              {collapsed ? (
                <ChevronRight size={18} aria-hidden="true" />
              ) : (
                <ChevronLeft size={18} aria-hidden="true" />
              )}
            </IconButton>
          </div>

          <SidebarNavigation
            pathname={pathname}
            collapsed={collapsed}
            subscriptionsSlot={subscriptionsSlot}
            watchLaterBadgeSlot={watchLaterBadgeSlot}
          />
        </aside>
      )}

      {/* Desktop-only overlay drawer for /watch/* routes (no mobile drawer below lg) */}
      {overlayOnly && drawerOpen && (
        <div className="fixed inset-0 z-50 hidden lg:block">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation"
            onClick={handleScrimOrCloseClick}
            className={getDrawerScrimClassName(scrimBlurEnabled)}
          />

          <aside
            id="veyro-nav-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute bottom-0 left-0 top-0 w-[min(82vw,240px)] overflow-y-auto border-r border-white/10 bg-veyro-bg px-3 pb-6 pt-3 shadow-2xl motion-safe:animate-[veyro-drawer-slide-in_180ms_ease-out] motion-reduce:animate-none"
          >
            <div className="mb-4 flex h-12 items-center justify-between border-b border-slate-800 px-1 pb-3">
              <span className="text-lg font-bold tracking-wide text-white">
                VEY<span className="text-veyro-coral">R</span>O
              </span>

              <IconButton
                aria-label="Close navigation"
                onClick={handleScrimOrCloseClick}
                variant="ghost"
                className="text-slate-300 hover:bg-veyro-surface"
              >
                <X size={21} />
              </IconButton>
            </div>

            <SidebarNavigation
              pathname={pathname}
              collapsed={false}
              subscriptionsSlot={subscriptionsSlot}
              watchLaterBadgeSlot={watchLaterBadgeSlot}
              onNavigate={handleDrawerLinkClick}
            />
          </aside>
        </div>
      )}
    </>
  );
}
