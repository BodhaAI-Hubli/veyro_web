import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { Skeleton } from "@/components/ui";
import { veyroClerkAppearance } from "../../clerk-appearance";

function SignInContent() {
  return <SignIn appearance={veyroClerkAppearance} />;
}

export default function SignInPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[460px] w-full max-w-md" />}>
      <SignInContent />
    </Suspense>
  );
}
