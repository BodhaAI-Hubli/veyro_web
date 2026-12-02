import { Skeleton } from "@/components/ui";

export default function OnboardingLoading() {
  return (
    <main
      role="status"
      aria-label="Loading account setup"
      className="flex min-h-screen items-center justify-center bg-veyro-bg px-4"
    >
      <div className="w-full max-w-lg space-y-4">
        <Skeleton rounded="sm" className="mx-auto h-10 w-36" />
        <Skeleton rounded="sm" className="mx-auto h-7 w-52" />
        <Skeleton rounded="lg" className="h-[420px] w-full" />
      </div>
    </main>
  );
}
