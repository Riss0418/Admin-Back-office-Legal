import { NextRequest, NextResponse } from "next/server";
import { appendAudit, getDb, getStaffById } from "@/lib/db";
import {
  abortIdempotentRequest,
  beginIdempotentRequest,
  completeIdempotentRequest,
  extractRequestMeta,
  verifyCsrfRequest,
} from "@/lib/security";
import {
  CONFIDENTIALITY_LABELS,
  FieldChange,
  STATUS_LABELS,
} from "@/lib/types";
import { updateRecordSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const record = db.records.find((r) => r.id === id);
  if (!record) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }
  const history = db.auditLogs.filter((l) => l.targetIds.includes(id)).slice(0, 25);
  return NextResponse.json({ record, history });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const scope = `PATCH:/api/records/${id}`;
  const { ipAddress, userAgent, requestId } = extractRequestMeta(req);
  const actor = getStaffById(req.headers.get("x-actor-id"));

  const csrf = verifyCsrfRequest(req);
  if (!csrf.valid) {
    appendAudit({
      action: "security.csrf_blocked",
      severity: "critical",
      actor: { id: "unknown", name: "Unverified Request", role: "External" },
      targetType: "record",
      targetIds: [id],
      targetSummary: scope,
      summary: csrf.reason || "Blocked record update due to invalid CSRF token",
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const idemp = beginIdempotentRequest(req, scope, body);
  if (idemp.state === "missing") {
    return NextResponse.json(
      { error: "Idempotency-Key header is required.", code: "IDEMPOTENCY_KEY_REQUIRED" },
      { status: 400 }
    );
  }
  if (idemp.state === "mismatch") {
    return NextResponse.json(
      { error: "Idempotency-Key reused with different payload.", code: "IDEMPOTENCY_PAYLOAD_MISMATCH" },
      { status: 422 }
    );
  }
  if (idemp.state === "in_flight") {
    return NextResponse.json(
      { error: "Update is already in flight. Please wait.", code: "REQUEST_IN_FLIGHT" },
      { status: 409 }
    );
  }
  if (idemp.state === "replay") {
    return NextResponse.json(idemp.responseBody, {
      status: idemp.httpStatus,
      headers: { "X-Idempotent-Replay": "true" },
    });
  }

  const db = getDb();
  const idx = db.records.findIndex((r) => r.id === id);
  if (idx === -1) {
    abortIdempotentRequest(scope, idemp.key);
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  const parsed = updateRecordSchema.safeParse(body);
  if (!parsed.success) {
    abortIdempotentRequest(scope, idemp.key);
    return NextResponse.json(
      {
        error: "Validation failed.",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const existing = db.records[idx];
  const patch = parsed.data;

  // Optimistic concurrency check if version supplied
  if (patch.version !== undefined && patch.version !== existing.version) {
    abortIdempotentRequest(scope, idemp.key);
    return NextResponse.json(
      {
        error: "This record was modified by another staff member. Refresh and try again.",
        code: "VERSION_CONFLICT",
      },
      { status: 409 }
    );
  }

  const changes: FieldChange[] = [];
  const next = { ...existing };

  const track = (field: string, label: string, before: unknown, after: unknown) => {
    if (String(before) !== String(after)) {
      changes.push({ field, label, before, after });
    }
  };

  if (patch.title !== undefined) {
    track("title", "Title", existing.title, patch.title);
    next.title = patch.title;
  }
  if (patch.clientName !== undefined) {
    track("clientName", "Client", existing.clientName, patch.clientName);
    next.clientName = patch.clientName;
  }
  if (patch.recordType !== undefined) {
    track("recordType", "Type", existing.recordType, patch.recordType);
    next.recordType = patch.recordType;
  }
  if (patch.practiceArea !== undefined) {
    track("practiceArea", "Practice Area", existing.practiceArea, patch.practiceArea);
    next.practiceArea = patch.practiceArea;
  }
  if (patch.status !== undefined) {
    track(
      "status",
      "Status",
      STATUS_LABELS[existing.status],
      STATUS_LABELS[patch.status]
    );
    next.status = patch.status;
  }
  if (patch.confidentiality !== undefined) {
    track(
      "confidentiality",
      "Confidentiality",
      CONFIDENTIALITY_LABELS[existing.confidentiality],
      CONFIDENTIALITY_LABELS[patch.confidentiality]
    );
    next.confidentiality = patch.confidentiality;
  }
  if (patch.assignedPartnerId !== undefined) {
    const newPartner = getStaffById(patch.assignedPartnerId);
    track(
      "assignedPartnerName",
      "Assigned Partner",
      existing.assignedPartnerName,
      newPartner.name
    );
    next.assignedPartnerId = newPartner.id;
    next.assignedPartnerName = newPartner.name;
  }
  if (patch.jurisdiction !== undefined) {
    track("jurisdiction", "Jurisdiction", existing.jurisdiction, patch.jurisdiction);
    next.jurisdiction = patch.jurisdiction;
  }
  if (patch.contractValue !== undefined) {
    track("contractValue", "Value (USD)", existing.contractValue, patch.contractValue);
    next.contractValue = patch.contractValue;
  }
  if (patch.filingDate !== undefined) {
    track("filingDate", "Filing Date", existing.filingDate, patch.filingDate);
    next.filingDate = patch.filingDate;
  }
  if (patch.dueDate !== undefined) {
    track("dueDate", "Due Date", existing.dueDate, patch.dueDate);
    next.dueDate = patch.dueDate;
  }
  if (patch.retentionYears !== undefined) {
    track("retentionYears", "Retention (yrs)", existing.retentionYears, patch.retentionYears);
    next.retentionYears = patch.retentionYears;
  }
  if (patch.description !== undefined) {
    track("description", "Description", existing.description, patch.description);
    next.description = patch.description;
  }
  if (patch.tags !== undefined) {
    track("tags", "Tags", existing.tags.join(", "), patch.tags.join(", "));
    next.tags = patch.tags;
  }

  next.version = existing.version + 1;
  next.updatedAt = new Date().toISOString();
  next.updatedBy = actor.name;

  db.records[idx] = next;

  const isArchiveToggle =
    patch.status === "archived" && existing.status !== "archived";
  const isRestoreToggle =
    existing.status === "archived" && patch.status && patch.status !== "archived";

  appendAudit({
    action: isArchiveToggle
      ? "record.archived"
      : isRestoreToggle
      ? "record.restored"
      : "record.updated",
    severity: isArchiveToggle ? "warning" : "info",
    actor,
    targetType: "record",
    targetIds: [next.id],
    targetSummary: `${next.matterNumber} · ${next.title}`,
    summary:
      patch.reason ||
      (changes.length > 0
        ? `Updated ${changes.map((c) => c.label).join(", ")} on ${next.matterNumber}`
        : `Saved ${next.matterNumber} with no field changes`),
    changes,
    ipAddress,
    userAgent,
    csrfVerified: true,
    idempotencyKey: idemp.key,
    requestId,
    affectedCount: 1,
  });

  const payload = { record: next, requestId };
  completeIdempotentRequest(scope, idemp.key, 200, payload);
  return NextResponse.json(payload, { status: 200 });
}
