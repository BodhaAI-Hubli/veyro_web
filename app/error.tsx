"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, ErrorState } from "@/components/ui";

export default function RootError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("VEYRO route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-veyro-bg px-4 text-white">
      <ErrorState
        title="Something went wrong"
        message="We encountered an unexpected error loading this page. Try again or return home."
        onRetry={retry}
        action={
          <Link href="/">
            <Button variant="outline" size="md">
              Go home
            </Button>
          </Link>
        }
      />
    </main>
  );
}
