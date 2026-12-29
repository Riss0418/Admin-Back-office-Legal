import { NextResponse } from "next/server";
import { computeDashboardSummary } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const summary = computeDashboardSummary();
  return NextResponse.json(summary, {
    headers: { "Cache-Control": "no-store" },
  });
}
