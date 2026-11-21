"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  Home,
  Clapperboard,
  Plus,
  CircleUserRound,
  X,
  Upload,
  Video,
  ChevronRight,
} from "lucide-react";

const navItems = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shorts", href: "/shorts", icon: Clapperboard },
  { label: "Create", href: "#create", icon: Plus },
  { label: "Subscriptions", href: "/subscriptions", icon: Video },
  { label: "You", href: "/profile", icon: CircleUserRound },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { isLoaded, isSignedIn, user } = useUser();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      {/* Create menu backdrop and panel */}
      {createOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close create menu"
            onClick={() => setCreateOpen(false)}
            className="absolute inset-0 bg-black/60"
          />

          <div className="absolute bottom-[76px] left-1/2 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 rounded-2xl border border-slate-700 bg-[#1E293B] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-white">Create on VEYRO</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Share something with your audience
                </p>
              </div>

              <button
                type="button"
                aria-label="Close create menu"
                onClick={() => setCreateOpen(false)}
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-700 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <Link
              href="/studio/upload"
              onClick={() => setCreateOpen(false)}
              className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-slate-700"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF4757] to-[#FFA502] text-white">
                <Upload size={22} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block font-medium text-white">
                  Upload video
                </span>
                <span className="mt-1 block text-xs text-slate-400">
                  Upload a video for viewers
                </span>
              </span>

              <ChevronRight size={18} className="text-slate-500" />
            </Link>

            <Link
              href="/studio/shorts/create"
              onClick={() => setCreateOpen(false)}
              className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-slate-700"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF4757] to-[#FFA502] text-white">
                <Clapperboard size={22} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block font-medium text-white">
                  Create Short
                </span>
                <span className="mt-1 block text-xs text-slate-400">
                  Share a vertical short video
                </span>
              </span>

              <ChevronRight size={18} className="text-slate-500" />
            </Link>
          </div>
        </div>
      )}

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-800 bg-[#0B0F19]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;

            if (item.label === "Create") {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setCreateOpen((value) => !value)}
                  aria-label="Create content"
                  aria-expanded={createOpen}
                  className="flex min-w-0 flex-col items-center justify-center gap-1 text-slate-300 transition hover:text-white"
                >
                  <span className="flex h-9 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#FF4757] to-[#FFA502] text-white shadow-lg shadow-[#FF4757]/15">
                    {createOpen ? <X size={24} /> : <Plus size={25} />}
                  </span>

                  <span className="text-[10px] font-medium">Create</span>
                </button>
              );
            }

            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 transition ${
                  active ? "text-[#FF4757]" : "text-slate-400 hover:text-white"
                }`}
              >
                {item.label === "You" ? (
                  <span
                    className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded-full p-[2px] ${
                      active
                        ? "bg-gradient-to-br from-[#FF4757] to-[#FFA502]"
                        : "bg-slate-600"
                    }`}
                  >
                    <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#0B0F19]">
                      {isLoaded && isSignedIn && user?.imageUrl ? (
                        <Image
                          src={user.imageUrl}
                          alt="Your profile"
                          width={28}
                          height={28}
                          unoptimized
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <CircleUserRound size={19} className="text-slate-300" />
                      )}
                    </span>
                  </span>
                ) : (
                  <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                )}

                <span className="max-w-full truncate px-1 text-[10px] font-medium">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
