import { Suspense } from "react";
import Image from "next/image";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import OnboardingForm from "./OnboardingForm";

function OnboardingLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-veyro-bg px-4">
      <p className="text-sm text-slate-400">Loading your account...</p>
    </main>
  );
}

async function OnboardingContent() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const supabase = await createServerSupabaseClient();

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("clerk_user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Failed to check onboarding profile:", error.message);
    throw new Error("Unable to verify your profile. Please try again.");
  }

  if (profile) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-veyro-bg px-4 py-16">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <Image
            src="/images/logo.png"
            alt="VEYRO"
            width={145}
            height={42}
            preload
            className="mx-auto mb-4 h-10 w-auto object-contain"
          />

          <h1 className="text-2xl font-bold text-white">Set up your account</h1>

          <p className="mt-2 text-sm text-slate-400">
            Choose a username and create your channel — you can change these
            later.
          </p>
        </div>

        <OnboardingForm />
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingLoading />}>
      <OnboardingContent />
    </Suspense>
  );
}
