import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { success: false, message: "Not signed in with Clerk." },
        { status: 401 },
      );
    }

    const supabase = await createServerSupabaseClient();

    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Supabase connection-check error:", error);

      return NextResponse.json(
        {
          success: false,
          message: "Supabase query failed.",
          code: error.code,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      clerkAuthenticated: true,
      supabaseConnected: true,
      profileFound: Boolean(data),
      profileId: data?.id ?? null,
    });
  } catch (error) {
    // Preserve Next.js prerendering and routing control-flow signals.
    unstable_rethrow(error);

    console.error("Connection check failed:", error);

    return NextResponse.json(
      { success: false, message: "Verification failed." },
      { status: 500 },
    );
  }
}
