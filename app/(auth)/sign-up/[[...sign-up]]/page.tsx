import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { Skeleton } from "@/components/ui";
import { veyroClerkAppearance } from "../../clerk-appearance";

function SignUpContent() {
  return <SignUp appearance={veyroClerkAppearance} />;
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[520px] w-full max-w-md" />}>
      <SignUpContent />
    </Suspense>
  );
}
