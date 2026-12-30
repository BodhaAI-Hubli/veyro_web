import Link from "next/link";
import type { ChannelTab } from "@/features/channels/types";

const TABS: ReadonlyArray<{ id: ChannelTab; label: string }> = [
  { id: "home", label: "Home" },
  { id: "videos", label: "Videos" },
  { id: "shorts", label: "Shorts" },
  { id: "about", label: "About" },
];

export default function ChannelTabs({
  handle,
  activeTab,
}: {
  handle: string;
  activeTab: ChannelTab;
}) {
  const encodedHandle = encodeURIComponent(handle);

  return (
    <nav
      aria-label="Channel sections"
      className="-mx-4 flex items-center gap-1 overflow-x-auto border-b border-white/[0.08] px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {TABS.map((tab) => {
        const active = activeTab === tab.id;
        const href =
          tab.id === "home"
            ? `/channel/${encodedHandle}`
            : `/channel/${encodedHandle}?tab=${tab.id}`;

        return (
          <Link
            key={tab.id}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex min-h-11 shrink-0 items-center px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              active ? "text-white" : "text-veyro-muted hover:text-white"
            }`}
          >
            <span>{tab.label}</span>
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
