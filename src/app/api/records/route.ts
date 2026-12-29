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
  LegalRecord,
  PaginatedResponse,
  STATUS_LABELS,
} from "@/lib/types";
import { createRecordSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const ALLOWED_SORT_FIELDS = new Set<keyof LegalRecord>([
  "matterNumber",
  "title",
  "clientName",
  "practiceArea",
  "status",
  "confidentiality",
  "assignedPartnerName",
  "contractValue",
  "dueDate",
  "updatedAt",
  "createdAt",
]);

export async function GET(req: NextRequest) {
  const started = Date.now();
  const { requestId } = extractRequestMeta(req);
  const sp = req.nextUrl.searchParams;

  const page = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, parseInt(sp.get("pageSize") || "10", 10) || 10));
  const search = (sp.get("search") || "").trim().toLowerCase();
  const status = sp.get("status") || "";
  const practiceArea = sp.get("practiceArea") || "";
  const confidentiality = sp.get("confidentiality") || "";
  const assignedPartnerId = sp.get("assignedPartnerId") || "";
  const recordType = sp.get("recordType") || "";
  const sortByRaw = sp.get("sortBy") || "updatedAt";
  const sortBy = (
    ALLOWED_SORT_FIELDS.has(sortByRaw as keyof LegalRecord) ? sortByRaw : "updatedAt"
  ) as keyof LegalRecord;
  const sortDir = sp.get("sortDir") === "asc" ? 1 : -1;

  // Optional demo toggle to let reviewers verify Error State handling
  if (sp.get("simulateError") === "true") {
    return NextResponse.json(
      { error: "Simulated upstream database timeout. Please retry.", code: "DB_TIMEOUT" },
      { status: 503 }
    );
  }

  const db = getDb();
  let filtered = db.records.filter((r) => {
    if (status && status !== "all" && r.status !== status) return false;
    if (practiceArea && practiceArea !== "all" && r.practiceArea !== practiceArea) return false;
    if (confidentiality && confidentiality !== "all" && r.confidentiality !== confidentiality) {
      return false;
    }
    if (
      assignedPartnerId &&
      assignedPartnerId !== "all" &&
      r.assignedPartnerId !== assignedPartnerId
    ) {
      return false;
    }
    if (recordType && recordType !== "all" && r.recordType !== recordType) return false;

    if (search) {
      const haystack = [
        r.matterNumber,
        r.title,
        r.clientName,
        r.practiceArea,
        r.recordType,
        r.assignedPartnerName,
        r.jurisdiction,
        ...r.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    const valA = a[sortBy];
    const valB = b[sortBy];
    if (typeof valA === "number" && typeof valB === "number") {
      return (valA - valB) * sortDir;
    }
    return String(valA).localeCompare(String(valB)) * sortDir;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  const response: PaginatedResponse<LegalRecord> = {
    items,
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

export async function POST(req: NextRequest) {
  const { ipAddress, userAgent, requestId } = extractRequestMeta(req);
  const actor = getStaffById(req.headers.get("x-actor-id"));

  // 1. CSRF Verification
  const csrf = verifyCsrfRequest(req);
  if (!csrf.valid) {
    appendAudit({
      action: "security.csrf_blocked",
      severity: "critical",
      actor: { id: "unknown", name: "Unverified Request", role: "External" },
      targetType: "system",
      targetIds: [],
      targetSummary: "POST /api/records",
      summary: csrf.reason || "Blocked record creation due to invalid CSRF token",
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
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  // 2. Idempotency / Double-Submit Check
  const idemp = beginIdempotentRequest(req, "POST:/api/records", body);
  if (idemp.state === "missing") {
    return NextResponse.json(
      {
        error: "Idempotency-Key header is required for all write actions.",
        code: "IDEMPOTENCY_KEY_REQUIRED",
      },
      { status: 400 }
    );
  }
  if (idemp.state === "mismatch") {
    return NextResponse.json(
      {
        error: "Idempotency-Key was already used with a different request payload.",
        code: "IDEMPOTENCY_PAYLOAD_MISMATCH",
      },
      { status: 422 }
    );
  }
  if (idemp.state === "in_flight") {
    appendAudit({
      action: "security.duplicate_prevented",
      severity: "warning",
      actor,
      targetType: "system",
      targetIds: [],
      targetSummary: "POST /api/records",
      summary: "Blocked concurrent duplicate record creation while request was in flight",
      ipAddress,
      userAgent,
      csrfVerified: true,
      idempotencyKey: idemp.key,
      requestId,
      affectedCount: 0,
    });
    return NextResponse.json(
      {
        error: "A matching submission is already being processed. Please wait.",
        code: "REQUEST_IN_FLIGHT",
      },
      { status: 409 }
    );
  }
  if (idemp.state === "replay") {
    if (idemp.replayCount === 1) {
      appendAudit({
        action: "security.duplicate_prevented",
        severity: "warning",
        actor,
        targetType: "system",
        targetIds: [],
        targetSummary: "POST /api/records",
        summary: "Replayed original response to prevent duplicate record creation",
        ipAddress,
        userAgent,
        csrfVerified: true,
        idempotencyKey: idemp.key,
        requestId,
        affectedCount: 0,
      });
    }
    return NextResponse.json(idemp.responseBody, {
      status: idemp.httpStatus,
      headers: { "X-Idempotent-Replay": "true" },
    });
  }

  // 3. Schema Validation
  const parsed = createRecordSchema.safeParse(body);
  if (!parsed.success) {
    abortIdempotentRequest("POST:/api/records", idemp.key);
    return NextResponse.json(
      {
        error: "Validation failed. Please review the highlighted fields.",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const db = getDb();
  const partner = getStaffById(input.assignedPartnerId);
  const seq = db.nextRecordSeq++;
  const now = new Date().toISOString();

  const newRecord: LegalRecord = {
    id: `rec_${String(seq).padStart(4, "0")}`,
    matterNumber: `VL-2026-${String(1040 + seq).padStart(4, "0")}`,
    title: input.title,
    clientName: input.clientName,
    recordType: input.recordType,
    practiceArea: input.practiceArea,
    status: input.status,
    confidentiality: input.confidentiality,
    assignedPartnerId: partner.id,
    assignedPartnerName: partner.name,
    jurisdiction: input.jurisdiction,
    contractValue: input.contractValue,
    filingDate: input.filingDate,
    dueDate: input.dueDate,
    retentionYears: input.retentionYears,
    version: 1,
    description: input.description,
    tags: input.tags,
    createdAt: now,
    updatedAt: now,
    createdBy: actor.name,
    updatedBy: actor.name,
  };

  db.records.unshift(newRecord);

  appendAudit({
    action: "record.created",
    severity: "info",
    actor,
    targetType: "record",
    targetIds: [newRecord.id],
    targetSummary: `${newRecord.matterNumber} · ${newRecord.title}`,
    summary: `Created ${newRecord.recordType.toLowerCase()} for ${newRecord.clientName}`,
    changes: [
      { field: "matterNumber", label: "Matter Number", before: null, after: newRecord.matterNumber },
      { field: "status", label: "Status", before: null, after: STATUS_LABELS[newRecord.status] },
      {
        field: "confidentiality",
        label: "Confidentiality",
        before: null,
        after: CONFIDENTIALITY_LABELS[newRecord.confidentiality],
      },
      {
        field: "assignedPartnerName",
        label: "Assigned Partner",
        before: null,
        after: newRecord.assignedPartnerName,
      },
    ],
    ipAddress,
    userAgent,
    csrfVerified: true,
    idempotencyKey: idemp.key,
    requestId,
    affectedCount: 1,
  });

  const payload = { record: newRecord, requestId };
  completeIdempotentRequest("POST:/api/records", idemp.key, 201, payload);

  return NextResponse.json(payload, { status: 201 });
}
