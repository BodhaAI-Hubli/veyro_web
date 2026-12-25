import Link from "next/link";
import { Clock, ThumbsUp } from "lucide-react";

export default function LibraryTabs({
  activeTab,
}: {
  activeTab: "saved" | "liked";
}) {
  return (
    <nav
      aria-label="Library sections"
      className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-4"
    >
      <Link
        href="/library"
        aria-current={activeTab === "saved" ? "page" : undefined}
        className={`inline-flex min-h-10 items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          activeTab === "saved"
            ? "border-transparent bg-veyro-coral text-white"
            : "border-white/10 bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
        }`}
      >
        <Clock size={15} aria-hidden="true" />
        <span>Watch later</span>
      </Link>

      <Link
        href="/library/liked"
        aria-current={activeTab === "liked" ? "page" : undefined}
        className={`inline-flex min-h-10 items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          activeTab === "liked"
            ? "border-transparent bg-veyro-coral text-white"
            : "border-white/10 bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
        }`}
      >
        <ThumbsUp size={15} aria-hidden="true" />
        <span>Liked videos</span>
      </Link>
    </nav>
  );
}
