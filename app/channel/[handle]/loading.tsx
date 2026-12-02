import ChannelSkeleton from "@/components/channels/ChannelSkeleton";

export default function ChannelLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg pb-20 text-white lg:pb-8">
      <div className="h-header border-b border-slate-800 bg-veyro-bg/95 px-5" />
      <div className="mx-auto max-w-container px-4 py-5 sm:px-6 lg:px-8">
        <ChannelSkeleton />
      </div>
    </main>
  );
}
