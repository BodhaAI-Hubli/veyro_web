import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkReportRateLimit } from "./rate-limit";
import type { SubmitReportResult } from "./types";
import { validateReportInput } from "./utils";

/**
 * Submit a write-only report through SECURITY DEFINER `submit_report` RPC.
 * Never exposes `public.reports` rows to clients or creators.
 */
export async function submitContentReport(
  rawInput: unknown,
): Promise<SubmitReportResult> {
  const validation = validateReportInput(rawInput);
  if (!validation.ok) {
    return { status: "bad_request", message: validation.message };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to report content." };
  }

  const rate = checkReportRateLimit(userId);
  if (!rate.allowed) {
    return { status: "rate_limited", message: rate.message };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("submit_report", {
      p_target_type: validation.data.targetType,
      p_target_id: validation.data.targetId,
      p_reason: validation.data.reason,
      p_note: validation.data.note,
    });

    if (error) {
      if (error.code === "42501") {
        return {
          status: "no_profile",
          message: "Finish setting up your profile before submitting a report.",
        };
      }
      if (error.code === "22023") {
        return {
          status: "bad_request",
          message: error.message || "Invalid report request.",
        };
      }
      if (error.code === "P0002") {
        return { status: "not_found", message: "Target content not found." };
      }
      if (error.code === "23505") {
        return {
          status: "duplicate",
          message: "You have already reported this content.",
        };
      }

      console.error("[VEYRO] submit_report RPC failed:", error.message);
      return {
        status: "error",
        message: "Could not submit report right now. Please try again.",
      };
    }

    const reportId =
      typeof data === "string"
        ? data
        : typeof (data as { id?: string } | null)?.id === "string"
          ? ((data as { id: string }).id)
          : "";

    return { status: "ok", reportId };
  } catch (error) {
    console.error("[VEYRO] submitContentReport failed:", error);
    return {
      status: "error",
      message: "Could not submit report right now. Please try again.",
    };
  }
}
