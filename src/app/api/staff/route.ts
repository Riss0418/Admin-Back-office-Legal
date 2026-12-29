import { NextResponse } from "next/server";
import { STAFF_DIRECTORY } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ items: STAFF_DIRECTORY });
}
