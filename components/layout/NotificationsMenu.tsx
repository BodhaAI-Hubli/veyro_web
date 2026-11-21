"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Heart, MessageCircle, UserPlus } from "lucide-react";

type Notification = {
  id: number;
  title: string;
  message: string;
  type: "like" | "comment" | "subscriber";
  read: boolean;
};

const initialNotifications: Notification[] = [
  {
    id: 1,
    title: "Video engagement",
    message: "Your video activity will appear here.",
    type: "like",
    read: false,
  },
  {
    id: 2,
    title: "Community activity",
    message: "Comments and replies will appear here.",
    type: "comment",
    read: false,
  },
  {
    id: 3,
    title: "Creator updates",
    message: "New subscriber activity will appear here.",
    type: "subscriber",
    read: true,
  },
];

export default function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] =
    useState<Notification[]>(initialNotifications);
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function markAllAsRead() {
    setNotifications((items) => items.map((item) => ({ ...item, read: true })));
  }

  function markAsRead(id: number) {
    setNotifications((items) =>
      items.map((item) => (item.id === id ? { ...item, read: true } : item)),
    );
  }

  function renderIcon(type: Notification["type"]) {
    if (type === "like") return <Heart size={18} />;
    if (type === "comment") return <MessageCircle size={18} />;
    return <UserPlus size={18} />;
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-200 hover:bg-slate-800"
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span className="absolute right-1 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-[#0B0F19] bg-[#FF4757] px-1 text-[9px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-slate-700 bg-[#1E293B] shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-700 p-4">
            <div>
              <h2 className="font-semibold text-white">Notifications</h2>
              <p className="mt-1 text-xs text-slate-400">
                {unreadCount ? `${unreadCount} unread` : "You're all caught up"}
              </p>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                title="Mark all as read"
                aria-label="Mark all as read"
                className="rounded-full p-2 text-slate-300 hover:bg-slate-700"
              >
                <CheckCheck size={19} />
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => markAsRead(item.id)}
                  className={`flex w-full items-start gap-3 border-b border-slate-700/60 p-4 text-left hover:bg-slate-700/60 ${
                    item.read ? "" : "bg-slate-800/50"
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-700 text-[#FFA502]">
                    {renderIcon(item.type)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      {item.message}
                    </span>
                  </span>

                  {!item.read && (
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#FF4757]" />
                  )}
                </button>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
