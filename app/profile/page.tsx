"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  ArrowLeft,
  Home,
  CircleUserRound,
  UserRoundPen,
  ChevronRight,
  Video,
  Wallet,
  History,
  ListVideo,
  Clock,
  ThumbsUp,
  Download,
  ShoppingBag,
  Settings,
  Bell,
  ShieldCheck,
  HelpCircle,
  MessageSquareWarning,
  LogOut,
  Plus,
  CreditCard,
  Globe,
  X,
  LoaderCircle,
} from "lucide-react";

const sections = [
  {
    title: "Your channel",
    items: [
      {
        label: "My channel",
        description: "View your public creator page",
        href: "/channel",
        icon: CircleUserRound,
      },
      {
        label: "Creator Studio",
        description: "Manage content and analytics",
        href: "/studio",
        icon: Video,
      },
      {
        label: "Your videos",
        description: "Manage uploaded videos",
        href: "/studio/videos",
        icon: ListVideo,
      },
      {
        label: "Earnings",
        description: "Creator earnings and UPI tips",
        href: "/studio/earnings",
        icon: Wallet,
      },
    ],
  },
  {
    title: "Your activity",
    items: [
      {
        label: "History",
        description: "Videos you've watched",
        href: "/history",
        icon: History,
      },
      {
        label: "Playlists",
        description: "Your saved playlists",
        href: "/playlists",
        icon: ListVideo,
      },
      {
        label: "Watch later",
        description: "Your saved videos",
        href: "/watch-later",
        icon: Clock,
      },
      {
        label: "Liked videos",
        description: "Videos you liked",
        href: "/liked",
        icon: ThumbsUp,
      },
      {
        label: "Downloads",
        description: "Offline videos, if supported",
        href: "/downloads",
        icon: Download,
      },
    ],
  },
  {
    title: "Purchases",
    items: [
      {
        label: "Your orders",
        description: "Products and transactions",
        href: "/purchases",
        icon: ShoppingBag,
      },
      {
        label: "Payment settings",
        description: "Manage payment preferences",
        href: "/settings/payments",
        icon: CreditCard,
      },
    ],
  },
  {
    title: "Settings and support",
    items: [
      {
        label: "Settings",
        description: "Manage your account",
        href: "/settings",
        icon: Settings,
      },
      {
        label: "Notifications",
        description: "Notification preferences",
        href: "/settings/notifications",
        icon: Bell,
      },
      {
        label: "Language",
        description: "Language and regional settings",
        href: "/settings/language",
        icon: Globe,
      },
      {
        label: "Privacy and security",
        description: "Control account privacy",
        href: "/settings/privacy",
        icon: ShieldCheck,
      },
      {
        label: "Help",
        description: "Get help with VEYRO",
        href: "/help",
        icon: HelpCircle,
      },
      {
        label: "Send feedback",
        description: "Report an issue or suggest an idea",
        href: "/feedback",
        icon: MessageSquareWarning,
      },
    ],
  },
];

export default function ProfilePage() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);

    try {
      await signOut({ redirectUrl: "/" });
    } catch (error) {
      console.error("Unable to sign out:", error);
      setSigningOut(false);
    }
  }

  if (!isLoaded) {
    return (
      <main className="min-h-screen bg-[#0B0F19] px-4 pb-24 pt-6 text-white">
        <div className="mx-auto max-w-2xl animate-pulse space-y-4">
          <div className="h-8 w-40 rounded bg-slate-800" />
          <div className="h-28 rounded-2xl bg-[#1E293B]" />
          <div className="h-60 rounded-2xl bg-[#1E293B]" />
        </div>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0F19] px-5 pb-24 text-white">
        <section className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#1E293B] p-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#FF4757] to-[#FFA502]">
            <CircleUserRound size={32} />
          </div>

          <h1 className="text-xl font-bold">Welcome to VEYRO</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Sign in to manage your channel, saved videos and preferences.
          </p>

          <Link
            href="/sign-in"
            className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] font-semibold text-white"
          >
            Sign in
          </Link>

          <Link
            href="/sign-up"
            className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-slate-700 text-sm text-slate-200 hover:bg-slate-800"
          >
            Create an account
          </Link>

          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to VEYRO
          </Link>
        </section>
      </main>
    );
  }

  const displayName = user.fullName || user.username || "VEYRO Creator";

  const email = user.primaryEmailAddress?.emailAddress || "";

  return (
    <main className="min-h-screen bg-[#0B0F19] px-3 pb-28 pt-4 text-white sm:px-5 sm:pt-6 lg:pb-8">
      <div className="mx-auto max-w-2xl">
        {/* Navigation header */}
        <header className="mb-5 flex items-center gap-3">
          <Link
            href="/"
            aria-label="Back to VEYRO home"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-800 text-slate-300 transition hover:bg-[#1E293B] hover:text-white"
          >
            <ArrowLeft size={20} />
          </Link>

          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold">Your account</h1>
            <p className="text-xs text-slate-500">
              Manage your VEYRO experience
            </p>
          </div>

          <Link
            href="/"
            className="flex h-10 items-center gap-2 rounded-full px-3 text-sm text-slate-300 transition hover:bg-[#1E293B] hover:text-white"
          >
            <Home size={18} />
            <span className="hidden sm:inline">Home</span>
          </Link>
        </header>

        {/* Profile card */}
        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-[#1E293B]">
          <div className="flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#FF4757] to-[#FFA502] p-[2px]">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#0B0F19]">
                {user.imageUrl ? (
                  <Image
                    src={user.imageUrl}
                    alt="Profile photo"
                    width={64}
                    height={64}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CircleUserRound size={32} />
                )}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-bold">{displayName}</h2>
              <p className="mt-1 truncate text-sm text-slate-400">{email}</p>
              {user.username && (
                <p className="mt-1 truncate text-xs text-slate-500">
                  @{user.username}
                </p>
              )}
            </div>

            <Link
              href="/profile/edit"
              aria-label="Edit profile"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-600 text-slate-300 hover:bg-slate-700"
            >
              <UserRoundPen size={19} />
            </Link>
          </div>

          <div className="grid grid-cols-2 border-t border-slate-700">
            <Link
              href="/profile/edit"
              className="flex min-h-12 items-center justify-center gap-2 border-r border-slate-700 px-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              <UserRoundPen size={17} />
              Edit profile
            </Link>

            <Link
              href="/settings/accounts"
              className="flex min-h-12 items-center justify-center gap-2 px-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              <Plus size={18} />
              Accounts
            </Link>
          </div>
        </section>

        {/* Navigation sections */}
        {sections.map((section) => (
          <section key={section.title} className="mt-6">
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">
              {section.title}
            </h2>

            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#111827] p-1.5 sm:p-2">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`group flex min-h-[60px] items-center gap-3 rounded-xl px-3 py-2.5 transition sm:gap-4 sm:px-4 ${
                      active
                        ? "bg-[#1E293B] text-white"
                        : "text-slate-200 hover:bg-[#1E293B]"
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                        active
                          ? "bg-gradient-to-br from-[#FF4757] to-[#FFA502] text-white"
                          : "bg-[#1E293B] text-slate-300 group-hover:text-[#FFA502]"
                      }`}
                    >
                      <Icon size={20} strokeWidth={1.8} />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {item.label}
                      </span>
                      <span className="mt-1 block truncate text-xs text-slate-500">
                        {item.description}
                      </span>
                    </span>

                    <ChevronRight
                      size={18}
                      className="shrink-0 text-slate-600 group-hover:text-slate-300"
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        {/* Sign out */}
        <button
          type="button"
          onClick={() => setConfirmSignOut(true)}
          className="mt-6 flex min-h-12 w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm font-semibold text-[#FF6B78] transition hover:bg-red-500/10"
        >
          <LogOut size={20} />
          Sign out
          <ChevronRight size={18} className="ml-auto" />
        </button>

        <p className="mt-6 text-center text-xs tracking-wide text-slate-600">
          VEYRO · WATCH. CREATE. BELONG.
        </p>
      </div>

      {/* Sign-out confirmation */}
      {confirmSignOut && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-3 sm:items-center"
          onClick={() => !signingOut && setConfirmSignOut(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-title"
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#1E293B] p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="signout-title" className="text-lg font-bold">
                Sign out of VEYRO?
              </h2>
              <button
                type="button"
                aria-label="Close confirmation"
                disabled={signingOut}
                onClick={() => setConfirmSignOut(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <div className="text-sm leading-6 text-slate-400">
              You&apos;ll need to sign in again to access your account and
              creator tools.
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setConfirmSignOut(false)}
                className="min-h-11 rounded-xl border border-slate-600 px-3 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {signingOut && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
