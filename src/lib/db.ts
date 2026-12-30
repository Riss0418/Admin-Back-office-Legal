import crypto from "crypto";
import {
  AuditAction,
  AuditLogEntry,
  ConfidentialityLevel,
  DashboardSummary,
  FieldChange,
  LegalRecord,
  PracticeArea,
  RecordStatus,
  RecordType,
  StaffMember,
  CONFIDENTIALITY_LABELS,
  STATUS_LABELS,
} from "./types";

export const STAFF_DIRECTORY: StaffMember[] = [
  {
    id: "stf_01",
    name: "Ananya Deshmukh",
    role: "Managing Partner",
    email: "a.deshmukh@vanguardllp.in",
    initials: "AD",
    department: "M&A",
  },
  {
    id: "stf_02",
    name: "Vikramaditya Mehta",
    role: "Senior Partner",
    email: "v.mehta@vanguardllp.in",
    initials: "VM",
    department: "Corporate Governance",
  },
  {
    id: "stf_03",
    name: "Priya Nair",
    role: "Senior Partner",
    email: "p.nair@vanguardllp.in",
    initials: "PN",
    department: "IP & Licensing",
  },
  {
    id: "stf_04",
    name: "Rohan Kulkarni",
    role: "Associate",
    email: "r.kulkarni@vanguardllp.in",
    initials: "RK",
    department: "Commercial Contracts",
  },
  {
    id: "stf_05",
    name: "Meera Iyer",
    role: "Compliance Officer",
    email: "m.iyer@vanguardllp.in",
    initials: "MI",
    department: "Regulatory Compliance",
  },
  {
    id: "stf_06",
    name: "Arjun Malhotra",
    role: "Senior Partner",
    email: "a.malhotra@vanguardllp.in",
    initials: "AM",
    department: "Litigation",
  },
  {
    id: "stf_07",
    name: "Kavita Joshi",
    role: "Paralegal",
    email: "k.joshi@vanguardllp.in",
    initials: "KJ",
    department: "Employment",
  },
  {
    id: "stf_08",
    name: "Siddharth Rao",
    role: "Associate",
    email: "s.rao@vanguardllp.in",
    initials: "SR",
    department: "Real Estate",
  },
];

export function getStaffById(id?: string | null): StaffMember {
  return STAFF_DIRECTORY.find((s) => s.id === id) ?? STAFF_DIRECTORY[0];
}

const CLIENTS = [
  "Sahyadri Holdings Pvt. Ltd.",
  "Deccan BioLabs Ltd.",
  "Kaveri Energy Partners",
  "Malabar Logistics Group",
  "Indus Financial Services Ltd.",
  "Vindhya Software Systems",
  "Narmada MedTech Ltd.",
  "Konkan Manufacturing Co.",
  "Surya Retail Ventures",
  "Aravalli Capital Partners",
  "Gagan Aerospace Ltd.",
  "Coromandel Healthcare",
  "Nilgiri Cloud Technologies",
  "Satpura Semiconductor",
  "Godavari Infrastructure Fund",
];

const JURISDICTIONS = [
  "Mumbai, Maharashtra",
  "New Delhi, Delhi NCR",
  "Bengaluru, Karnataka",
  "Hyderabad, Telangana",
  "Chennai, Tamil Nadu",
  "Pune, Maharashtra",
  "Ahmedabad, Gujarat",
  "Kolkata, West Bengal",
];

const TITLE_TEMPLATES: Record<PracticeArea, string[]> = {
  "M&A": [
    "Series C Strategic Acquisition — Asset Purchase",
    "Cross-Border Merger Due Diligence Package",
    "Minority Equity Buyout & Shareholder Agreement",
    "Spin-Off Carve-Out Closing Binder",
    "Joint Venture Formation & Capital Schedule",
  ],
  "Corporate Governance": [
    "Annual Board Consent & Director Indemnification",
    "Memorandum & Articles of Association Filing",
    "Audit Committee Charter Amendment",
    "Executive ESOP Incentive Plan Adoption",
    "Annual General Meeting Regulatory Disclosure",
  ],
  "Commercial Contracts": [
    "Master Services Agreement — Enterprise Tier",
    "Global Supply Chain Distribution Contract",
    "Data Processing Addendum & SCC Annexes",
    "Strategic Channel Reseller Agreement",
    "Cloud Hosting SLA & Liability Cap Addendum",
  ],
  "IP & Licensing": [
    "Patent Portfolio Cross-License Framework",
    "Core SDK Source Code Escrow Agreement",
    "Global Trademark Coexistence Settlement",
    "University Research Technology Transfer",
    "Brand Licensing & Quality Control Schedule",
  ],
  "Regulatory Compliance": [
    "SEBI LODR Reg. 30 Material Event Filing",
    "DPDP Act 2023 Readiness Review",
    "Anti-Bribery & PCA Annual Certification",
    "SCOMET Export Control Classification Memo",
    "Companies Act Internal Control Remediation Log",
  ],
  Litigation: [
    "Commercial Breach Discovery Protective Order",
    "Shareholder Oppression Defense Strategy",
    "Arbitration Statement of Claim — MCIA",
    "Trade Secret Injunction Motion Package",
    "Confidential Settlement & Release Deed",
  ],
  Employment: [
    "Executive Separation & Non-Solicit Agreement",
    "Pan-India Employee Handbook Compliance",
    "Domestic Mobility Secondment Letter Template",
    "Restrictive Covenant Enforceability Opinion",
    "ESOP Vesting Acceleration Amendment",
  ],
  "Real Estate": [
    "Headquarters Class-A Commercial Lease",
    "Industrial Logistics Hub Sale-Leaseback",
    "Environmental Phase I Diligence Waiver",
    "Sublease Consent & Estoppel Certificate",
    "Construction Development Financing Deed",
  ],
};

const TAG_POOL = [
  "high-priority",
  "board-approved",
  "cross-border",
  "q1-closing",
  "redline-active",
  "external-counsel",
  "retention-hold",
  "regulatory-filing",
  "signature-ready",
  "diligence",
];

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isoDateDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoTimestampHoursAgo(hours: number): string {
  const d = new Date();
  d.setTime(d.getTime() - hours * 3600 * 1000);
  return d.toISOString();
}

function buildSeedRecords(): LegalRecord[] {
  const rand = deterministicRand(20261229);
  const areas = Object.keys(TITLE_TEMPLATES) as PracticeArea[];
  const recordTypes: RecordType[] = [
    "Matter",
    "Contract",
    "Board Resolution",
    "Filing",
    "NDA",
    "Legal Memo",
    "Settlement",
  ];
  const statuses: RecordStatus[] = [
    "active",
    "active",
    "active",
    "under_review",
    "under_review",
    "pending_signature",
    "closed",
    "archived",
  ];
  const confLevels: ConfidentialityLevel[] = [
    "internal",
    "confidential",
    "confidential",
    "attorney_client_privileged",
    "public",
  ];

  const records: LegalRecord[] = [];
  for (let i = 0; i < 64; i++) {
    const area = areas[i % areas.length];
    const titles = TITLE_TEMPLATES[area];
    const title = titles[Math.floor(i / areas.length) % titles.length];
    const client = CLIENTS[Math.floor(rand() * CLIENTS.length)];
    const partner = STAFF_DIRECTORY[Math.floor(rand() * STAFF_DIRECTORY.length)];
    const status = statuses[Math.floor(rand() * statuses.length)];
    const confidentiality = confLevels[Math.floor(rand() * confLevels.length)];
    const recordType = recordTypes[Math.floor(rand() * recordTypes.length)];
    const jurisdiction = JURISDICTIONS[Math.floor(rand() * JURISDICTIONS.length)];
    const valueBase = area === "M&A" ? 8_500_000 : area === "Real Estate" ? 3_200_000 : 450_000;
    const contractValue = Math.round((valueBase * (0.35 + rand() * 3.1)) / 5000) * 5000;
    const filingOffset = -Math.floor(10 + rand() * 240);
    const dueOffset =
      status === "closed" || status === "archived"
        ? -Math.floor(2 + rand() * 90)
        : Math.floor(-3 + rand() * 75);
    const createdHoursAgo = Math.floor(24 + rand() * 24 * 60);
    const updatedHoursAgo = Math.max(1, Math.floor(createdHoursAgo * rand() * 0.4));
    const creator = STAFF_DIRECTORY[Math.floor(rand() * STAFF_DIRECTORY.length)];
    const updater = STAFF_DIRECTORY[Math.floor(rand() * STAFF_DIRECTORY.length)];

    const tagCount = 1 + Math.floor(rand() * 3);
    const tags: string[] = [];
    for (let t = 0; t < tagCount; t++) {
      const candidate = TAG_POOL[Math.floor(rand() * TAG_POOL.length)];
      if (!tags.includes(candidate)) tags.push(candidate);
    }

    records.push({
      id: `rec_${String(i + 1).padStart(4, "0")}`,
      matterNumber: `VL-2026-${String(1041 + i).padStart(4, "0")}`,
      title: i >= 40 ? `${title} (Phase II)` : title,
      clientName: client,
      recordType,
      practiceArea: area,
      status,
      confidentiality,
      assignedPartnerId: partner.id,
      assignedPartnerName: partner.name,
      jurisdiction,
      contractValue,
      filingDate: isoDateDaysFromNow(filingOffset),
      dueDate: isoDateDaysFromNow(dueOffset),
      retentionYears: confidentiality === "attorney_client_privileged" ? 15 : 7,
      version: 1 + Math.floor(rand() * 4),
      description: `Formal ${recordType.toLowerCase()} maintained under ${area} practice group for ${client}. Governed by ${jurisdiction} law. Subject to firm document retention and privilege protocols.`,
      tags,
      createdAt: isoTimestampHoursAgo(createdHoursAgo),
      updatedAt: isoTimestampHoursAgo(updatedHoursAgo),
      createdBy: creator.name,
      updatedBy: updater.name,
    });
  }

  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function buildSeedAudit(records: LegalRecord[]): AuditLogEntry[] {
  const rand = deterministicRand(998877);
  const logs: AuditLogEntry[] = [];
  const actions: Array<{ action: AuditAction; severity: AuditLogEntry["severity"] }> = [
    { action: "record.updated", severity: "info" },
    { action: "record.created", severity: "info" },
    { action: "bulk.status_updated", severity: "warning" },
    { action: "bulk.assigned", severity: "info" },
    { action: "bulk.confidentiality_updated", severity: "warning" },
    { action: "record.archived", severity: "warning" },
    { action: "records.exported", severity: "info" },
    { action: "security.duplicate_prevented", severity: "warning" },
    { action: "security.csrf_blocked", severity: "critical" },
  ];

  for (let i = 0; i < 42; i++) {
    const pick = actions[Math.floor(rand() * actions.length)];
    const actor = STAFF_DIRECTORY[Math.floor(rand() * STAFF_DIRECTORY.length)];
    const rec = records[i % records.length];
    const hoursAgo = i * 3 + Math.floor(rand() * 3);
    const reqId = `req_seed_${String(1000 + i)}`;
    const idemp = `idemp_${crypto.createHash("sha1").update(reqId).digest("hex").slice(0, 16)}`;

    if (pick.action === "bulk.status_updated") {
      const targetSlice = records.slice(i % 10, (i % 10) + 4);
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: pick.severity,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "bulk",
        targetIds: targetSlice.map((r) => r.id),
        targetSummary: `${targetSlice.length} matters (${targetSlice[0].matterNumber}…)`,
        summary: `Updated status to Under Review for ${targetSlice.length} selected records`,
        changes: [
          {
            field: "status",
            label: "Status",
            before: "Active",
            after: "Under Review",
          },
        ],
        metadata: {
          ipAddress: "10.24.8.14",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: targetSlice.length,
          batchId: `batch_${String(200 + i)}`,
        },
      });
    } else if (pick.action === "bulk.assigned") {
      const targetPartner = STAFF_DIRECTORY[(i + 2) % STAFF_DIRECTORY.length];
      const targetSlice = records.slice((i * 2) % 12, ((i * 2) % 12) + 3);
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: pick.severity,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "bulk",
        targetIds: targetSlice.map((r) => r.id),
        targetSummary: `${targetSlice.length} matters reassigned`,
        summary: `Reassigned ${targetSlice.length} records to ${targetPartner.name}`,
        changes: [
          {
            field: "assignedPartnerName",
            label: "Assigned Partner",
            before: rec.assignedPartnerName,
            after: targetPartner.name,
          },
        ],
        metadata: {
          ipAddress: "10.24.8.22",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: targetSlice.length,
          batchId: `batch_${String(200 + i)}`,
        },
      });
    } else if (pick.action === "bulk.confidentiality_updated") {
      const targetSlice = records.slice(i % 8, (i % 8) + 2);
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: pick.severity,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "bulk",
        targetIds: targetSlice.map((r) => r.id),
        targetSummary: `${targetSlice.length} matters reclassified`,
        summary: `Reclassified ${targetSlice.length} records as Attorney-Client Privileged`,
        changes: [
          {
            field: "confidentiality",
            label: "Confidentiality",
            before: "Confidential",
            after: "Privileged",
          },
        ],
        metadata: {
          ipAddress: "10.24.8.9",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: targetSlice.length,
          batchId: `batch_${String(200 + i)}`,
        },
      });
    } else if (pick.action === "security.csrf_blocked") {
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: "critical",
        actorId: "unknown",
        actorName: "Unverified Request",
        actorRole: "External",
        targetType: "system",
        targetIds: [],
        targetSummary: "POST /api/records/bulk",
        summary: "Blocked write attempt due to missing or mismatched CSRF token",
        changes: [],
        metadata: {
          ipAddress: "198.51.100.42",
          userAgent: "External-HTTP-Client/2.0",
          csrfVerified: false,
          requestId: reqId,
          affectedCount: 0,
        },
      });
    } else if (pick.action === "security.duplicate_prevented") {
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: "warning",
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "record",
        targetIds: [rec.id],
        targetSummary: `${rec.matterNumber} · ${rec.clientName}`,
        summary: `Prevented duplicate submission via Idempotency-Key replay`,
        changes: [],
        metadata: {
          ipAddress: "10.24.8.19",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: 0,
        },
      });
    } else if (pick.action === "record.created") {
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: "info",
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "record",
        targetIds: [rec.id],
        targetSummary: `${rec.matterNumber} · ${rec.title}`,
        summary: `Created new ${rec.recordType.toLowerCase()} for ${rec.clientName}`,
        changes: [
          { field: "status", label: "Status", before: null, after: STATUS_LABELS[rec.status] },
          {
            field: "confidentiality",
            label: "Confidentiality",
            before: null,
            after: CONFIDENTIALITY_LABELS[rec.confidentiality],
          },
        ],
        metadata: {
          ipAddress: "10.24.8.11",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: 1,
        },
      });
    } else {
      logs.push({
        id: `aud_${String(1000 + i)}`,
        timestamp: isoTimestampHoursAgo(hoursAgo),
        action: pick.action,
        severity: pick.severity,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        targetType: "record",
        targetIds: [rec.id],
        targetSummary: `${rec.matterNumber} · ${rec.title}`,
        summary:
          pick.action === "record.archived"
            ? `Archived matter ${rec.matterNumber} per retention schedule`
            : pick.action === "records.exported"
            ? `Exported CSV snapshot of ${rec.practiceArea} records`
            : `Updated metadata fields on ${rec.matterNumber}`,
        changes:
          pick.action === "record.updated"
            ? [
                {
                  field: "dueDate",
                  label: "Due Date",
                  before: isoDateDaysFromNow(14),
                  after: rec.dueDate,
                },
              ]
            : pick.action === "record.archived"
            ? [
                {
                  field: "status",
                  label: "Status",
                  before: "Closed",
                  after: "Archived",
                },
              ]
            : [],
        metadata: {
          ipAddress: "10.24.8.16",
          userAgent: "Mozilla/5.0 Vanguard-Workstation/131",
          csrfVerified: true,
          idempotencyKey: idemp,
          requestId: reqId,
          affectedCount: 1,
        },
      });
    }
  }

  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

interface LawFirmDatabase {
  records: LegalRecord[];
  auditLogs: AuditLogEntry[];
  nextRecordSeq: number;
  nextAuditSeq: number;
}

const globalForDb = globalThis as unknown as { __vlDb?: LawFirmDatabase };

export function getDb(): LawFirmDatabase {
  if (!globalForDb.__vlDb) {
    const records = buildSeedRecords();
    const auditLogs = buildSeedAudit(records);
    globalForDb.__vlDb = {
      records,
      auditLogs,
      nextRecordSeq: 65,
      nextAuditSeq: 2000,
    };
  }
  return globalForDb.__vlDb;
}

export function appendAudit(params: {
  action: AuditAction;
  severity?: AuditLogEntry["severity"];
  actor: StaffMember | { id: string; name: string; role: string };
  targetType: AuditLogEntry["targetType"];
  targetIds: string[];
  targetSummary: string;
  summary: string;
  changes?: FieldChange[];
  ipAddress: string;
  userAgent: string;
  csrfVerified: boolean;
  idempotencyKey?: string;
  requestId: string;
  affectedCount: number;
  batchId?: string;
}): AuditLogEntry {
  const db = getDb();
  const entry: AuditLogEntry = {
    id: `aud_${db.nextAuditSeq++}`,
    timestamp: new Date().toISOString(),
    action: params.action,
    severity: params.severity ?? "info",
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    targetType: params.targetType,
    targetIds: params.targetIds,
    targetSummary: params.targetSummary,
    summary: params.summary,
    changes: params.changes ?? [],
    metadata: {
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      csrfVerified: params.csrfVerified,
      idempotencyKey: params.idempotencyKey,
      requestId: params.requestId,
      affectedCount: params.affectedCount,
      batchId: params.batchId,
    },
  };
  db.auditLogs.unshift(entry);
  return entry;
}

export function computeDashboardSummary(): DashboardSummary {
  const db = getDb();
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const in14Days = new Date(now.getTime() + 14 * 86400 * 1000).toISOString().slice(0, 10);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400 * 1000).toISOString();

  const areaMap = new Map<PracticeArea, { count: number; value: number }>();
  const statusMap = new Map<RecordStatus, number>();

  let activeMatters = 0;
  let underReview = 0;
  let pendingSignature = 0;
  let privilegedCount = 0;
  let archivedCount = 0;
  let upcomingDeadlines = 0;
  let totalPortfolioValue = 0;

  for (const r of db.records) {
    if (r.status === "active") activeMatters++;
    if (r.status === "under_review") underReview++;
    if (r.status === "pending_signature") pendingSignature++;
    if (r.status === "archived") archivedCount++;
    if (r.confidentiality === "attorney_client_privileged") privilegedCount++;
    if (
      r.status !== "closed" &&
      r.status !== "archived" &&
      r.dueDate >= todayStr &&
      r.dueDate <= in14Days
    ) {
      upcomingDeadlines++;
    }
    if (r.status !== "archived") {
      totalPortfolioValue += r.contractValue;
    }

    const a = areaMap.get(r.practiceArea) ?? { count: 0, value: 0 };
    a.count += 1;
    a.value += r.contractValue;
    areaMap.set(r.practiceArea, a);

    statusMap.set(r.status, (statusMap.get(r.status) ?? 0) + 1);
  }

  let auditEventsToday = 0;
  let auditEventsLast7d = 0;
  let csrfBlockedCount = 0;
  let duplicatesPreventedCount = 0;

  for (const log of db.auditLogs) {
    if (log.timestamp.slice(0, 10) === todayStr) auditEventsToday++;
    if (log.timestamp >= sevenDaysAgo) auditEventsLast7d++;
    if (log.action === "security.csrf_blocked") csrfBlockedCount++;
    if (log.action === "security.duplicate_prevented") duplicatesPreventedCount++;
  }

  const upcomingRecords = db.records
    .filter((r) => r.status !== "closed" && r.status !== "archived")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  return {
    totalRecords: db.records.length,
    activeMatters,
    underReview,
    pendingSignature,
    privilegedCount,
    archivedCount,
    upcomingDeadlines,
    totalPortfolioValue,
    auditEventsToday,
    auditEventsLast7d,
    csrfBlockedCount,
    duplicatesPreventedCount,
    byPracticeArea: Array.from(areaMap.entries())
      .map(([area, data]) => ({ area, ...data }))
      .sort((a, b) => b.count - a.count),
    byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })),
    recentAudit: db.auditLogs.slice(0, 8),
    upcomingRecords,
  };
}
