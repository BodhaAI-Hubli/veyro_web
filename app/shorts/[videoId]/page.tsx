import type { Metadata } from "next";
import ShortsPageLayout from "@/components/shorts/ShortsPageLayout";
import { getPublicShortMetadata } from "@/features/videos/service";

type ShortByIdPageProps = {
  params: Promise<{ videoId: string }>;
};

export async function generateMetadata({
  params,
}: ShortByIdPageProps): Promise<Metadata> {
  const { videoId } = await params;
  const shortMeta = await getPublicShortMetadata(videoId);

  if (!shortMeta) {
    return {
      title: "Shorts · VEYRO",
      description: "Swipe through vertical Shorts from creators on VEYRO.",
    };
  }

  const description =
    shortMeta.description?.trim().slice(0, 160) ||
    "Watch this Short on VEYRO.";

  return {
    title: `${shortMeta.title} · Shorts · VEYRO`,
    description,
    openGraph: {
      title: shortMeta.title,
      description,
      type: "video.other",
      images: shortMeta.thumbnail_url
        ? [{ url: shortMeta.thumbnail_url }]
        : undefined,
    },
  };
}

export default function ShortByIdPage({ params }: ShortByIdPageProps) {
  return (
    <ShortsPageLayout
      resolveInitialShortId={async () => {
        const { videoId } = await params;
        return videoId.trim() || null;
      }}
    />
  );
}
