import type { Metadata } from "next";
import { Suspense } from "react";
import { Palette } from "lucide-react";
import ChannelCustomizationForm from "@/components/studio/ChannelCustomizationForm";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { getMyChannelCustomizationData } from "@/features/channels/customization";

export const metadata: Metadata = {
  title: "Customization · Creator Studio · VEYRO",
  description: "Edit your channel name, handle, avatar, banner, area, category, and featured video.",
};

function CustomizationSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-full rounded-card" />
      <Skeleton className="h-80 w-full rounded-card" />
    </div>
  );
}

async function CustomizationContent() {
  const result = await getMyChannelCustomizationData();

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to customize your channel"
          message="Update your channel branding, handle, and featured video after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel" || !result.channel) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Channel setup needed"
          message="Create your channel first before customizing branding."
        />
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load channel customization"
          message="Please refresh the page to retry."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-coral">
          <Palette className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Channel Branding</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Customization</h1>
        <p className="mt-0.5 text-sm text-veyro-muted">
          Update how your channel appears across Hubli-Dharwad.
        </p>
      </header>

      <ChannelCustomizationForm
        initialChannel={result.channel}
        readyPublicVideos={result.readyPublicVideos}
      />
    </div>
  );
}

export default function StudioCustomizationPage() {
  return (
    <Suspense fallback={<CustomizationSkeleton />}>
      <CustomizationContent />
    </Suspense>
  );
}
