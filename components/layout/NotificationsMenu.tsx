"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { EmptyState, IconButton } from "@/components/ui";

export default function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <IconButton
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        variant="ghost"
        className="relative text-slate-200"
      >
        <Bell size={21} />
      </IconButton>

      {open && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-card border border-slate-700 bg-veyro-surface shadow-2xl"
        >
          <div className="border-b border-slate-700 p-4">
            <h2 className="font-semibold text-white">Notifications</h2>
            <p className="mt-1 text-xs text-veyro-muted">
              You&apos;re all caught up
            </p>
          </div>

          <div className="p-3">
            <EmptyState
              icon={
                <Bell
                  size={22}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              }
              title="No notifications yet"
              message="Comments, likes, and subscriber updates will appear here."
            />
          </div>
        </section>
      )}
    </div>
  );
}
