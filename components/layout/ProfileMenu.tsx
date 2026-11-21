"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SignInButton, useClerk, useUser } from "@clerk/nextjs";
import {
  UserRound,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  ChartNoAxesColumnIncreasing,
  Wallet,
  Settings,
  CircleHelp,
  MessageSquare,
  ListVideo,
  ShieldCheck,
  LogOut,
  Plus,
  X,
  Download,
  Sun,
  Moon,
  Monitor,
  Check,
} from "lucide-react";

type MenuLink = {
  label: string;
  href: string;
  icon: typeof UserRound;
  description?: string;
};

type Theme = "dark" | "light";

const creatorLinks: MenuLink[] = [
  {
    label: "Creator Studio",
    href: "/studio",
    icon: Clapperboard,
    description: "Manage your channel",
  },
  {
    label: "Your videos",
    href: "/studio/videos",
    icon: ListVideo,
  },
  {
    label: "Analytics",
    href: "/studio/analytics",
    icon: ChartNoAxesColumnIncreasing,
  },
  {
    label: "Earnings",
    href: "/studio/earnings",
    icon: Wallet,
  },
];

const accountLinks: MenuLink[] = [
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Privacy", href: "/settings/privacy", icon: ShieldCheck },
  { label: "Help & support", href: "/help", icon: CircleHelp },
  { label: "Send feedback", href: "/feedback", icon: MessageSquare },
];

function MenuItem({
  item,
  onNavigate,
}: {
  item: MenuLink;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      role="menuitem"
      onClick={onNavigate}
      className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
    >
      <Icon
        size={18}
        className="shrink-0 text-slate-400 transition-colors group-hover:text-[#FFA502]"
      />

      <span className="min-w-0 flex-1">
        <span className="block font-medium">{item.label}</span>

        {item.description && (
          <span className="mt-0.5 block text-xs text-slate-500">
            {item.description}
          </span>
        )}
      </span>

      <ChevronRight
        size={15}
        className="text-slate-600 opacity-0 transition-opacity group-hover:opacity-100"
      />
    </Link>
  );
}

export default function ProfileMenu() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();

  const [open, setOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [dataSaver, setDataSaver] = useState(() => {
    try {
      return localStorage.getItem("veyro-data-saver") === "true";
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const savedTheme = localStorage.getItem("veyro-theme");
      return savedTheme === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = document.documentElement;

    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
    root.style.colorScheme = theme;

    try {
      localStorage.setItem("veyro-theme", theme);
    } catch {
      // Theme remains active for the current session.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("veyro-data-saver", String(dataSaver));
    } catch {
      // Data Saver remains active for the current session.
    }

    // Other components can listen for this event and adapt video quality.
    window.dispatchEvent(
      new CustomEvent("veyro:data-saver-change", {
        detail: { enabled: dataSaver },
      }),
    );
  }, [dataSaver]);

  // Close when clicking outside the menu or pressing Escape.
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
        setConfirmSignOut(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmSignOut(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function closeMenu() {
    setOpen(false);
    setConfirmSignOut(false);
  }

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);

    try {
      await signOut({ redirectUrl: "/" });
    } catch (error) {
      console.error("VEYRO sign-out failed:", error);
      setSigningOut(false);
    }
  }

  if (!isLoaded) {
    return (
      <div className="hidden h-10 w-10 animate-pulse rounded-full bg-slate-800 lg:block" />
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="hidden lg:block">
        <SignInButton mode="redirect">
          <button
            type="button"
            className="flex items-center gap-2 rounded-full border border-[#FF4757]/40 bg-[#FF4757]/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-[#FF4757] hover:bg-[#FF4757]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
          >
            <UserRound size={17} />
            Sign in
          </button>
        </SignInButton>
      </div>
    );
  }

  const displayName =
    user.fullName || user.username || user.firstName || "VEYRO Creator";

  const email = user.primaryEmailAddress?.emailAddress || "Email not available";

  const avatar = user.imageUrl;

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div ref={menuRef} className="relative hidden lg:block">
      {/* Avatar trigger */}
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
          setConfirmSignOut(false);
        }}
        className={`group flex items-center gap-2 rounded-full p-1 pr-2 transition ${
          open
            ? "bg-white/[0.08] ring-1 ring-white/10"
            : "hover:bg-white/[0.06]"
        }`}
      >
        <span className="relative block h-9 w-9 overflow-hidden rounded-full bg-gradient-to-br from-[#FF4757] to-[#FFA502] p-[2px]">
          <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#111827] text-xs font-bold text-white">
            {avatar ? (
              <img
                src={avatar}
                alt={displayName}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </span>
        </span>

        <ChevronDown
          size={15}
          className={`text-slate-400 transition-transform ${
            open ? "rotate-180 text-white" : "group-hover:text-white"
          }`}
        />
      </button>

      {/* Dropdown shell */}
      <div
        role="menu"
        aria-label="Account navigation"
        className={`absolute right-0 top-[calc(100%+8px)] z-[100] flex max-h-[calc(100dvh-88px)] w-[340px] origin-top-right flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-[#111722] shadow-[0_24px_80px_rgba(0,0,0,0.65)] transition duration-150 ${
          open
            ? "visible translate-y-0 scale-100 opacity-100"
            : "invisible -translate-y-2 scale-[0.98] opacity-0"
        }`}
      >
        {confirmSignOut ? (
          <div className="shrink-0 p-5">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-300">
                <LogOut size={19} />
              </div>

              <button
                type="button"
                aria-label="Cancel sign out"
                onClick={() => setConfirmSignOut(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <h3 className="mt-4 text-lg font-bold text-white">
              Sign out of VEYRO?
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              You will need to sign in again to access your account and creator
              tools.
            </p>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setConfirmSignOut(false)}
                className="flex-1 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.06] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex-1 rounded-xl bg-rose-500 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Scrollable content */}
            <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
              {/* Account identity */}
              <div className="border-b border-white/[0.08] bg-gradient-to-br from-[#1E293B]/70 to-transparent p-4">
                <div className="flex items-start gap-3">
                  <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#FF4757] to-[#FFA502] p-[2px]">
                    <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#111722] text-lg font-bold text-white">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={displayName}
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </span>
                  </span>

                  <div className="min-w-0 flex-1 pt-1">
                    <h3 className="truncate text-base font-bold text-white">
                      {displayName}
                    </h3>
                    <p className="mt-1 truncate text-xs text-slate-400">
                      {email}
                    </p>
                    {user.username && (
                      <p className="mt-1 truncate text-xs text-slate-500">
                        @{user.username}
                      </p>
                    )}
                  </div>
                </div>

                <Link
                  href="/channel"
                  role="menuitem"
                  onClick={closeMenu}
                  className="mt-4 flex items-center justify-between rounded-xl border border-[#FF4757]/25 bg-[#FF4757]/[0.07] px-3 py-2.5 text-sm font-semibold text-[#FF7B85] transition hover:border-[#FF4757]/50 hover:bg-[#FF4757]/[0.13] hover:text-white"
                >
                  View your channel
                  <ChevronRight size={16} />
                </Link>
              </div>

              {/* Creator workspace */}
              <div className="border-b border-white/[0.07] p-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  Creator workspace
                </p>

                {creatorLinks.map((item) => (
                  <MenuItem
                    key={item.href}
                    item={item}
                    onNavigate={closeMenu}
                  />
                ))}

                <Link
                  href="/studio/upload"
                  role="menuitem"
                  onClick={closeMenu}
                  className="mx-1 mt-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FF7A45] px-3 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#FF4757]/10 transition hover:brightness-110"
                >
                  <Plus size={17} />
                  Upload video
                </Link>
              </div>

              {/* Preferences */}
              <div className="border-b border-white/[0.07] p-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  Preferences
                </p>

                {/* Data Saver */}
                <div className="flex items-center gap-3 rounded-xl px-3 py-3">
                  <Download size={18} className="shrink-0 text-slate-400" />

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-200">
                      Data Saver
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Reduce video data usage
                    </span>
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={dataSaver}
                    aria-label="Toggle Data Saver"
                    onClick={() => setDataSaver((value) => !value)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      dataSaver ? "bg-[#FF4757]" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                        dataSaver ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>

                {/* Appearance */}
                <div className="px-3 py-3">
                  <div className="mb-3 flex items-center gap-3">
                    <Settings size={18} className="text-slate-400" />
                    <span className="text-sm font-medium text-slate-200">
                      Appearance
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      aria-pressed={theme === "dark"}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                        theme === "dark"
                          ? "border-[#FF4757]/60 bg-[#FF4757]/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07]"
                      }`}
                    >
                      <Moon size={16} />
                      Dark
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      aria-pressed={theme === "light"}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                        theme === "light"
                          ? "border-[#FF4757]/60 bg-[#FF4757]/10 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07]"
                      }`}
                    >
                      <Sun size={16} />
                      Light
                    </button>
                  </div>

                  <p className="mt-2 px-1 text-[11px] leading-4 text-slate-500">
                    Theme preference is saved on this device.
                  </p>
                </div>
              </div>

              {/* Account settings */}
              <div className="p-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                  Account & support
                </p>

                {accountLinks.map((item) => (
                  <MenuItem
                    key={item.href}
                    item={item}
                    onNavigate={closeMenu}
                  />
                ))}
              </div>
            </div>

            {/* Fixed footer */}
            <div className="shrink-0 border-t border-white/[0.08] bg-[#111722] p-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => setConfirmSignOut(true)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
              >
                <LogOut size={18} />
                Sign out
              </button>

              <p className="px-2 pb-1 pt-2 text-center text-[10px] tracking-wide text-slate-600">
                VEYRO · WATCH CREATE BELONG
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
