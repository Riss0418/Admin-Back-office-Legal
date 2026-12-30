import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { appendAudit, getDb, getStaffById } from "@/lib/db";
import {
  beginIdempotentRequest,
  completeIdempotentRequest,
  extractRequestMeta,
  verifyCsrfRequest,
} from "@/lib/security";
import { CONFIDENTIALITY_LABELS, STATUS_LABELS } from "@/lib/types";
import { csvCell } from "@/lib/utils";

export const dynamic = "force-dynamic";

const exportSchema = z.object({
  ids: z.array(z.string()).max(200).optional(),
});

export async function POST(req: NextRequest) {
  const scope = "POST:/api/records/export";
  const { ipAddress, userAgent, requestId } = extractRequestMeta(req);
  const actor = getStaffById(req.headers.get("x-actor-id"));

  const csrf = verifyCsrfRequest(req);
  if (!csrf.valid) {
    appendAudit({
      action: "security.csrf_blocked",
      severity: "critical",
      actor: { id: "unknown", name: "Unverified Request", role: "External" },
      targetType: "system",
      targetIds: [],
      targetSummary: scope,
      summary: csrf.reason || "Blocked CSV export due to invalid CSRF token",
      ipAddress,
      userAgent,
      csrfVerified: false,
      requestId,
      affectedCount: 0,
    });
    return NextResponse.json(
      { error: csrf.reason || "CSRF validation failed.", code: "CSRF_INVALID" },
      { status: 403 }
    );
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const idemp = beginIdempotentRequest(req, scope, body);
  if (idemp.state === "missing") {
    return NextResponse.json(
      { error: "Idempotency-Key header is required.", code: "IDEMPOTENCY_KEY_REQUIRED" },
      { status: 400 }
    );
  }
  if (idemp.state === "in_flight") {
    return NextResponse.json(
      { error: "Export already in progress.", code: "REQUEST_IN_FLIGHT" },
      { status: 409 }
    );
  }
  if (idemp.state === "mismatch") {
    return NextResponse.json(
      { error: "Idempotency-Key payload mismatch.", code: "IDEMPOTENCY_PAYLOAD_MISMATCH" },
      { status: 422 }
    );
  }
  if (idemp.state === "replay") {
    return NextResponse.json(idemp.responseBody, {
      status: idemp.httpStatus,
      headers: { "X-Idempotent-Replay": "true" },
    });
  }

  const parsed = exportSchema.safeParse(body);
  const ids = parsed.success && parsed.data.ids?.length ? new Set(parsed.data.ids) : null;

  const db = getDb();
  const rows = ids ? db.records.filter((r) => ids.has(r.id)) : db.records;

  const header = [
    "Matter Number",
    "Title",
    "Client",
    "Type",
    "Practice Area",
    "Status",
    "Confidentiality",
    "Assigned Partner",
    "Jurisdiction",
    "Value (INR)",
    "Filing Date",
    "Due Date",
    "Updated At",
  ].join(",");

  const csvLines = rows.map((r) =>
    [
      csvCell(r.matterNumber),
      csvCell(r.title),
      csvCell(r.clientName),
      csvCell(r.recordType),
      csvCell(r.practiceArea),
      csvCell(STATUS_LABELS[r.status]),
      csvCell(CONFIDENTIALITY_LABELS[r.confidentiality]),
      csvCell(r.assignedPartnerName),
      csvCell(r.jurisdiction),
      csvCell(r.contractValue),
      csvCell(r.filingDate),
      csvCell(r.dueDate),
      csvCell(r.updatedAt),
    ].join(",")
  );

  appendAudit({
    action: "records.exported",
    severity: "info",
    actor,
    targetType: ids ? "bulk" : "system",
    targetIds: ids ? rows.map((r) => r.id) : [],
    targetSummary: `${rows.length} record${rows.length === 1 ? "" : "s"} exported (CSV)`,
    summary: `Exported ${rows.length} ${ids ? "selected " : ""}legal record${rows.length === 1 ? "" : "s"} to CSV`,
    ipAddress,
    userAgent,
    csrfVerified: true,
    idempotencyKey: idemp.key,
    requestId,
    affectedCount: rows.length,
  });

  const payload = {
    filename: `vanguard-legal-records-${new Date().toISOString().slice(0, 10)}.csv`,
    csv: [header, ...csvLines].join("\n"),
    count: rows.length,
  };
  completeIdempotentRequest(scope, idemp.key, 200, payload);
  return NextResponse.json(payload, { status: 200 });
}
