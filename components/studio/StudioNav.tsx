"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  Palette,
  Settings,
  Upload,
  Video,
} from "lucide-react";

export const STUDIO_NAV_ITEMS = [
  { label: "Dashboard", href: "/studio", icon: LayoutDashboard, exact: true },
  { label: "Content", href: "/studio/videos", icon: Video, exact: false },
  {
    label: "Analytics",
    href: "/studio/analytics",
    icon: BarChart3,
    exact: false,
  },
  {
    label: "Comments",
    href: "/studio/comments",
    icon: MessageSquare,
    exact: false,
  },
  {
    label: "Customization",
    href: "/studio/customization",
    icon: Palette,
    exact: false,
  },
  { label: "Settings", href: "/studio/settings", icon: Settings, exact: false },
] as const;

export function isStudioLinkActive(
  pathname: string,
  href: string,
  exact: boolean,
): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function StudioDesktopSidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Creator Studio navigation"
      className="sticky top-header hidden h-[calc(100vh-4rem)] w-[224px] shrink-0 overflow-y-auto border-r border-white/[0.08] bg-veyro-bg px-3 py-5 lg:flex lg:flex-col"
    >
      <div className="mb-4 px-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-veyro-coral">
          Creator Studio
        </p>
        <Link
          href="/studio/upload"
          className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-pill bg-veyro-coral px-4 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Upload MP4</span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1">
        {STUDIO_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isStudioLinkActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-10 items-center gap-3 rounded-control px-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                active
                  ? "border border-veyro-coral/25 bg-veyro-coral/15 font-semibold text-white"
                  : "text-veyro-secondary hover:bg-veyro-surface/60 hover:text-white"
              }`}
            >
              <Icon
                size={18}
                className={active ? "text-veyro-coral" : "text-veyro-muted"}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 border-t border-white/[0.08] pt-4">
        <Link
          href="/"
          className="flex min-h-10 items-center gap-2.5 rounded-control px-3 text-xs font-medium text-veyro-muted transition hover:bg-veyro-surface/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to VEYRO</span>
        </Link>
      </div>
    </aside>
  );
}

export function StudioMobileTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Creator Studio sections"
      className="sticky top-header z-30 flex items-center gap-1 overflow-x-auto border-b border-white/[0.08] bg-veyro-bg px-3 [-ms-overflow-style:none] [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
    >
      {STUDIO_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isStudioLinkActive(pathname, item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              active ? "text-white" : "text-veyro-muted hover:text-white"
            }`}
          >
            <Icon
              size={15}
              className={active ? "text-veyro-coral" : "text-veyro-muted"}
              aria-hidden="true"
            />
            <span>{item.label}</span>
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-pill bg-veyro-coral"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
