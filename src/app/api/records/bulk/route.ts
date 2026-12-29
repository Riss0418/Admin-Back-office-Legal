import crypto from "crypto";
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
  AuditAction,
  CONFIDENTIALITY_LABELS,
  FieldChange,
  STATUS_LABELS,
} from "@/lib/types";
import { bulkActionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const scope = "POST:/api/records/bulk";
  const { ipAddress, userAgent, requestId } = extractRequestMeta(req);
  const actor = getStaffById(req.headers.get("x-actor-id"));

  // 1. CSRF Verification
  const csrf = verifyCsrfRequest(req);
  if (!csrf.valid) {
    appendAudit({
      action: "security.csrf_blocked",
      severity: "critical",
      actor: { id: "unknown", name: "Unverified Request", role: "External" },
      targetType: "bulk",
      targetIds: [],
      targetSummary: scope,
      summary: csrf.reason || "Blocked bulk operation due to invalid CSRF token",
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

  // 2. Idempotency Check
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
    appendAudit({
      action: "security.duplicate_prevented",
      severity: "warning",
      actor,
      targetType: "bulk",
      targetIds: [],
      targetSummary: scope,
      summary: "Blocked concurrent duplicate bulk submission while request was in flight",
      ipAddress,
      userAgent,
      csrfVerified: true,
      idempotencyKey: idemp.key,
      requestId,
      affectedCount: 0,
    });
    return NextResponse.json(
      { error: "This bulk action is already processing.", code: "REQUEST_IN_FLIGHT" },
      { status: 409 }
    );
  }
  if (idemp.state === "replay") {
    if (idemp.replayCount === 1) {
      appendAudit({
        action: "security.duplicate_prevented",
        severity: "warning",
        actor,
        targetType: "bulk",
        targetIds: [],
        targetSummary: scope,
        summary: "Prevented duplicate bulk execution via Idempotency-Key replay",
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

  // 3. Validate bulk command
  const parsed = bulkActionSchema.safeParse(body);
  if (!parsed.success) {
    abortIdempotentRequest(scope, idemp.key);
    return NextResponse.json(
      {
        error: "Invalid bulk action request.",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const cmd = parsed.data;
  const db = getDb();
  const idSet = new Set(cmd.ids);
  const targets = db.records.filter((r) => idSet.has(r.id));

  if (targets.length === 0) {
    abortIdempotentRequest(scope, idemp.key);
    return NextResponse.json(
      { error: "None of the selected records could be found.", code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  const batchId = `batch_${crypto.randomBytes(4).toString("hex")}`;
  let auditAction: AuditAction = "bulk.status_updated";
  let severity: "info" | "warning" | "critical" = "info";
  let summary = "";
  const changes: FieldChange[] = [];

  if (cmd.action === "status") {
    auditAction = cmd.status === "archived" ? "bulk.archived" : "bulk.status_updated";
    severity = cmd.status === "archived" ? "warning" : "info";
    const priorStatuses = Array.from(new Set(targets.map((t) => STATUS_LABELS[t.status])));
    for (const rec of targets) {
      rec.status = cmd.status;
      rec.version += 1;
      rec.updatedAt = now;
      rec.updatedBy = actor.name;
    }
    summary = `Updated status to ${STATUS_LABELS[cmd.status]} for ${targets.length} record${targets.length === 1 ? "" : "s"}`;
    changes.push({
      field: "status",
      label: "Status",
      before: priorStatuses.join(", "),
      after: STATUS_LABELS[cmd.status],
    });
  } else if (cmd.action === "assign") {
    auditAction = "bulk.assigned";
    const partner = getStaffById(cmd.assignedPartnerId);
    const priorPartners = Array.from(new Set(targets.map((t) => t.assignedPartnerName)));
    for (const rec of targets) {
      rec.assignedPartnerId = partner.id;
      rec.assignedPartnerName = partner.name;
      rec.version += 1;
      rec.updatedAt = now;
      rec.updatedBy = actor.name;
    }
    summary = `Assigned ${targets.length} record${targets.length === 1 ? "" : "s"} to ${partner.name}`;
    changes.push({
      field: "assignedPartnerName",
      label: "Assigned Partner",
      before: priorPartners.slice(0, 3).join(", ") + (priorPartners.length > 3 ? "…" : ""),
      after: partner.name,
    });
  } else if (cmd.action === "confidentiality") {
    auditAction = "bulk.confidentiality_updated";
    severity = "warning";
    const priorLevels = Array.from(
      new Set(targets.map((t) => CONFIDENTIALITY_LABELS[t.confidentiality]))
    );
    for (const rec of targets) {
      rec.confidentiality = cmd.confidentiality;
      rec.retentionYears = cmd.confidentiality === "attorney_client_privileged" ? 15 : rec.retentionYears;
      rec.version += 1;
      rec.updatedAt = now;
      rec.updatedBy = actor.name;
    }
    summary = `Reclassified ${targets.length} record${targets.length === 1 ? "" : "s"} as ${CONFIDENTIALITY_LABELS[cmd.confidentiality]}`;
    changes.push({
      field: "confidentiality",
      label: "Confidentiality",
      before: priorLevels.join(", "),
      after: CONFIDENTIALITY_LABELS[cmd.confidentiality],
    });
  } else if (cmd.action === "archive") {
    auditAction = "bulk.archived";
    severity = "warning";
    const priorStatuses = Array.from(new Set(targets.map((t) => STATUS_LABELS[t.status])));
    for (const rec of targets) {
      rec.status = "archived";
      rec.version += 1;
      rec.updatedAt = now;
      rec.updatedBy = actor.name;
    }
    summary = `Archived ${targets.length} record${targets.length === 1 ? "" : "s"} per firm retention policy`;
    changes.push({
      field: "status",
      label: "Status",
      before: priorStatuses.join(", "),
      after: "Archived",
    });
  } else if (cmd.action === "restore") {
    auditAction = "bulk.restored";
    severity = "info";
    for (const rec of targets) {
      rec.status = "active";
      rec.version += 1;
      rec.updatedAt = now;
      rec.updatedBy = actor.name;
    }
    summary = `Restored ${targets.length} archived record${targets.length === 1 ? "" : "s"} to Active`;
    changes.push({
      field: "status",
      label: "Status",
      before: "Archived",
      after: "Active",
    });
  }

  if (cmd.reason) {
    changes.push({ field: "reason", label: "Justification", before: null, after: cmd.reason });
  }

  const auditEntry = appendAudit({
    action: auditAction,
    severity,
    actor,
    targetType: "bulk",
    targetIds: targets.map((t) => t.id),
    targetSummary:
      targets.length <= 2
        ? targets.map((t) => t.matterNumber).join(", ")
        : `${targets.length} matters (${targets[0].matterNumber}, ${targets[1].matterNumber}…)`,
    summary,
    changes,
    ipAddress,
    userAgent,
    csrfVerified: true,
    idempotencyKey: idemp.key,
    requestId,
    affectedCount: targets.length,
    batchId,
  });

  const payload = {
    updatedCount: targets.length,
    batchId,
    auditId: auditEntry.id,
    requestId,
  };
  completeIdempotentRequest(scope, idemp.key, 200, payload);
  return NextResponse.json(payload, { status: 200 });
}
