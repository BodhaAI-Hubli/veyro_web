import type { Metadata } from "next";
import ShortsPageLayout from "@/components/shorts/ShortsPageLayout";

export const metadata: Metadata = {
  title: "Shorts · VEYRO",
  description: "Swipe through vertical Shorts from creators on VEYRO.",
};

type ShortsPageProps = {
  searchParams: Promise<{ v?: string | string[] }>;
};

export default function ShortsPage({ searchParams }: ShortsPageProps) {
  return (
    <ShortsPageLayout
      resolveInitialShortId={async () => {
        const resolved = await searchParams;
        const rawId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;
        return rawId?.trim() || null;
      }}
    />
  );
}
