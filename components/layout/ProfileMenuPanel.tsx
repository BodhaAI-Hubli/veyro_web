"use client";

import Link from "next/link";
import {
  UserRound,
  ChevronRight,
  Clapperboard,
  Clock,
  History,
  Settings,
  ThumbsUp,
  LogOut,
  Plus,
  Video,
  X,
  Download,
} from "lucide-react";
import { Avatar, Button, IconButton } from "@/components/ui";

type MenuLink = {
  label: string;
  href: string;
  icon: typeof UserRound;
  description?: string;
};

const creatorLinks: MenuLink[] = [
  {
    label: "Creator Studio",
    href: "/studio",
    icon: Clapperboard,
    description: "Channel overview, storage & drafts",
  },
  {
    label: "Your videos",
    href: "/studio/videos",
    icon: Video,
    description: "Edit details, visibility & delete",
  },
  {
    label: "Upload video",
    href: "/studio/upload",
    icon: Clapperboard,
    description: "Publish an MP4 to your channel",
  },
];

const libraryLinks: MenuLink[] = [
  {
    label: "History",
    href: "/history",
    icon: History,
    description: "Videos you recently watched",
  },
  {
    label: "Watch later",
    href: "/library",
    icon: Clock,
    description: "Saved videos to watch anytime",
  },
  {
    label: "Liked videos",
    href: "/library/liked",
    icon: ThumbsUp,
    description: "Videos you liked",
  },
];

const accountLinks: MenuLink[] = [
  { label: "Account & profile", href: "/profile", icon: Settings },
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
      className="group flex items-center gap-3 rounded-control px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
    >
      <Icon
        size={18}
        className="shrink-0 text-slate-400 transition-colors group-hover:text-veyro-gold"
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

interface ProfileMenuPanelProps {
  displayName: string;
  email: string;
  username: string | null;
  avatar: string | null;
  confirmSignOut: boolean;
  signingOut: boolean;
  dataSaver: boolean;
  onClose: () => void;
  onConfirmSignOut: (value: boolean) => void;
  onSignOut: () => void;
  onToggleDataSaver: () => void;
}

export default function ProfileMenuPanel({
  displayName,
  email,
  username,
  avatar,
  confirmSignOut,
  signingOut,
  dataSaver,
  onClose,
  onConfirmSignOut,
  onSignOut,
  onToggleDataSaver,
}: ProfileMenuPanelProps) {
  if (confirmSignOut) {
    return (
      <div className="shrink-0 p-5">
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-control bg-rose-500/10 text-rose-300">
            <LogOut size={19} />
          </div>

          <IconButton
            aria-label="Cancel sign out"
            onClick={() => onConfirmSignOut(false)}
            variant="subtle"
            size="sm"
          >
            <X size={18} />
          </IconButton>
        </div>

        <h3 className="mt-4 text-lg font-bold text-white">
          Sign out of VEYRO?
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          You will need to sign in again to access your account and creator
          tools.
        </p>

        <div className="mt-5 flex gap-2">
          <Button
            variant="outline"
            disabled={signingOut}
            onClick={() => onConfirmSignOut(false)}
            className="flex-1"
          >
            Cancel
          </Button>

          <Button
            variant="danger"
            loading={signingOut}
            onClick={onSignOut}
            className="flex-1"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        {/* Account identity */}
        <div className="border-b border-white/[0.08] bg-gradient-to-br from-veyro-surface/70 to-transparent p-4">
          <div className="flex items-start gap-3">
            <Avatar
              src={avatar}
              alt={displayName}
              name={displayName}
              size="lg"
              ring
            />

            <div className="min-w-0 flex-1 pt-1">
              <h3 className="truncate text-base font-bold text-white">
                {displayName}
              </h3>
              <p className="mt-1 truncate text-xs text-slate-400">{email}</p>
              {username && (
                <p className="mt-1 truncate text-xs text-slate-500">
                  @{username}
                </p>
              )}
            </div>
          </div>

          <Link
            href="/profile"
            role="menuitem"
            onClick={onClose}
            className="mt-4 flex items-center justify-between rounded-control border border-veyro-coral/25 bg-veyro-coral/[0.07] px-3 py-2.5 text-sm font-semibold text-veyro-coral transition hover:border-veyro-coral/50 hover:bg-veyro-coral/[0.13] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Manage your account
            <ChevronRight size={16} />
          </Link>
        </div>

        {/* Creator workspace */}
        <div className="border-b border-white/[0.07] p-2">
          <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Creator workspace
          </p>

          {creatorLinks.map((item) => (
            <MenuItem key={item.href} item={item} onNavigate={onClose} />
          ))}

          <Link
            href="/studio/upload"
            role="menuitem"
            onClick={onClose}
            className="mx-1 mt-1 flex items-center justify-center gap-2 rounded-control bg-gradient-to-r from-veyro-coral to-veyro-gold px-3 py-2.5 text-sm font-bold text-white shadow-lg shadow-veyro-coral/10 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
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

          <div className="flex items-center gap-3 rounded-control px-3 py-3">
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
              onClick={onToggleDataSaver}
              className={`relative h-6 w-11 shrink-0 rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                dataSaver ? "bg-veyro-coral" : "bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-pill bg-white transition-all ${
                  dataSaver ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Library & activity */}
        <div className="border-b border-white/[0.07] p-2">
          <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            You
          </p>

          {libraryLinks.map((item) => (
            <MenuItem key={item.href} item={item} onNavigate={onClose} />
          ))}
        </div>

        {/* Account settings */}
        <div className="p-2">
          <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            Account & support
          </p>

          {accountLinks.map((item) => (
            <MenuItem key={item.href} item={item} onNavigate={onClose} />
          ))}
        </div>
      </div>

      {/* Fixed footer */}
      <div className="shrink-0 border-t border-white/[0.08] bg-veyro-popover p-2">
        <button
          type="button"
          role="menuitem"
          onClick={() => onConfirmSignOut(true)}
          className="flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <LogOut size={18} />
          Sign out
        </button>

        <p className="px-2 pb-1 pt-2 text-center text-[10px] tracking-wide text-slate-600">
          VEYRO · WATCH CREATE BELONG
        </p>
      </div>
    </>
  );
}
