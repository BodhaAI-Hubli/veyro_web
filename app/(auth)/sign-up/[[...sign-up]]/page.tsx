import { Suspense } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { Skeleton } from "@/components/ui";
import { BRAND_CONFIG } from "@/config/brand";
import { veyroClerkAppearance } from "../../clerk-appearance";

function SignUpContent() {
  return <SignUp appearance={veyroClerkAppearance} />;
}

export default function SignUpPage() {
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      <Suspense fallback={<Skeleton className="h-[520px] w-full max-w-md" />}>
        <SignUpContent />
      </Suspense>

      <p className="max-w-sm text-center text-xs leading-5 text-veyro-muted">
        By creating an account, you agree to {BRAND_CONFIG.name}&apos;s{" "}
        <Link
          href="/terms"
          className="text-veyro-secondary underline-offset-4 hover:text-white hover:underline"
        >
          Terms of Service
        </Link>
        ,{" "}
        <Link
          href="/privacy"
          className="text-veyro-secondary underline-offset-4 hover:text-white hover:underline"
        >
          Privacy Policy
        </Link>
        , and{" "}
        <Link
          href="/community-guidelines"
          className="text-veyro-secondary underline-offset-4 hover:text-white hover:underline"
        >
          Community Guidelines
        </Link>
        .
      </p>
    </div>
  );
}
