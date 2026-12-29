import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { extractRequestMeta } from "@/lib/security";
import { AuditLogEntry, PaginatedResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const started = Date.now();
  const { requestId } = extractRequestMeta(req);
  const sp = req.nextUrl.searchParams;

  const page = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, parseInt(sp.get("pageSize") || "12", 10) || 12));
  const search = (sp.get("search") || "").trim().toLowerCase();
  const action = sp.get("action") || "";
  const severity = sp.get("severity") || "";
  const actorId = sp.get("actorId") || "";
  const category = sp.get("category") || "";

  if (sp.get("simulateError") === "true") {
    return NextResponse.json(
      { error: "Audit archive service temporarily unavailable.", code: "AUDIT_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const db = getDb();
  const filtered = db.auditLogs.filter((entry) => {
    if (action && action !== "all" && entry.action !== action) return false;
    if (severity && severity !== "all" && entry.severity !== severity) return false;
    if (actorId && actorId !== "all" && entry.actorId !== actorId) return false;
    if (category && category !== "all") {
      if (category === "bulk" && !entry.action.startsWith("bulk.")) return false;
      if (category === "security" && !entry.action.startsWith("security.")) return false;
      if (
        category === "records" &&
        !entry.action.startsWith("record.") &&
        entry.action !== "records.exported"
      ) {
        return false;
      }
    }
    if (search) {
      const hay = [
        entry.id,
        entry.action,
        entry.actorName,
        entry.actorRole,
        entry.targetSummary,
        entry.summary,
        entry.metadata.requestId,
        entry.metadata.idempotencyKey || "",
        entry.metadata.batchId || "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  const response: PaginatedResponse<AuditLogEntry> = {
    items: filtered.slice(start, start + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
    meta: {
      requestId,
      queryMs: Date.now() - started,
    },
  };

  return NextResponse.json(response, {
    headers: { "Cache-Control": "no-store" },
  });
}
