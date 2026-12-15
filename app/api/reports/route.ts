import { NextResponse } from "next/server";
import { submitContentReport } from "@/features/reports/service";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = await submitContentReport(body);

  if (result.status === "ok") {
    return NextResponse.json({ reportId: result.reportId }, { status: 201 });
  }

  if (result.status === "unauthenticated") {
    return NextResponse.json({ error: result.message }, { status: 401 });
  }
  if (result.status === "no_profile") {
    return NextResponse.json(
      { error: result.message, onboardingUrl: "/onboarding" },
      { status: 409 },
    );
  }
  if (result.status === "bad_request") {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  if (result.status === "not_found") {
    return NextResponse.json({ error: result.message }, { status: 404 });
  }
  if (result.status === "duplicate") {
    return NextResponse.json({ error: result.message }, { status: 409 });
  }
  if (result.status === "rate_limited") {
    return NextResponse.json({ error: result.message }, { status: 429 });
  }
  return NextResponse.json({ error: result.message }, { status: 500 });
}
