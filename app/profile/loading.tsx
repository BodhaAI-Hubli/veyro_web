import { Skeleton } from "@/components/ui";

export default function ProfileLoading() {
  return (
    <main
      role="status"
      aria-label="Loading profile"
      className="min-h-screen bg-veyro-bg px-4 pb-24 pt-6 text-white"
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton rounded="sm" className="h-8 w-40" />
        <Skeleton rounded="lg" className="h-28 w-full" />
        <Skeleton rounded="lg" className="h-60 w-full" />
      </div>
    </main>
  );
}
