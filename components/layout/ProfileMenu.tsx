"use client";

import { useEffect, useRef, useState } from "react";
import { SignInButton, useClerk, useUser } from "@clerk/nextjs";
import { ChevronDown, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui";
import ProfileMenuPanel, { type Theme } from "./ProfileMenuPanel";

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

    window.dispatchEvent(
      new CustomEvent("veyro:data-saver-change", {
        detail: { enabled: dataSaver },
      }),
    );
  }, [dataSaver]);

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
      <div className="hidden h-10 w-10 animate-pulse rounded-pill bg-slate-800 lg:block" />
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="hidden lg:block">
        <SignInButton mode="redirect">
          <button
            type="button"
            className="flex items-center gap-2 rounded-pill border border-veyro-coral/40 bg-veyro-coral/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-veyro-coral hover:bg-veyro-coral/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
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
  const avatar = user.imageUrl ?? null;

  return (
    <div ref={menuRef} className="relative hidden lg:block">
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
        className={`group flex items-center gap-2 rounded-pill p-1 pr-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          open
            ? "bg-white/[0.08] ring-1 ring-white/10"
            : "hover:bg-white/[0.06]"
        }`}
      >
        <Avatar
          src={avatar}
          alt={displayName}
          name={displayName}
          size="sm"
          ring
        />

        <ChevronDown
          size={15}
          className={`text-slate-400 transition-transform ${
            open ? "rotate-180 text-white" : "group-hover:text-white"
          }`}
        />
      </button>

      <div
        role="menu"
        aria-label="Account navigation"
        className={`absolute right-0 top-[calc(100%+8px)] z-[100] flex max-h-[calc(100dvh-88px)] w-[340px] origin-top-right flex-col overflow-hidden rounded-card border border-white/[0.09] bg-veyro-popover shadow-[0_24px_80px_rgba(0,0,0,0.65)] transition duration-150 ${
          open
            ? "visible translate-y-0 scale-100 opacity-100"
            : "invisible -translate-y-2 scale-[0.98] opacity-0"
        }`}
      >
        <ProfileMenuPanel
          displayName={displayName}
          email={email}
          username={user.username}
          avatar={avatar}
          confirmSignOut={confirmSignOut}
          signingOut={signingOut}
          dataSaver={dataSaver}
          theme={theme}
          onClose={closeMenu}
          onConfirmSignOut={setConfirmSignOut}
          onSignOut={handleSignOut}
          onToggleDataSaver={() => setDataSaver((value) => !value)}
          onSetTheme={setTheme}
        />
      </div>
    </div>
  );
}
