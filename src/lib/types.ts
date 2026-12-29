export const PRACTICE_AREAS = [
  "M&A",
  "Corporate Governance",
  "Commercial Contracts",
  "IP & Licensing",
  "Regulatory Compliance",
  "Litigation",
  "Employment",
  "Real Estate",
] as const;

export type PracticeArea = (typeof PRACTICE_AREAS)[number];

export const RECORD_STATUSES = [
  "active",
  "under_review",
  "pending_signature",
  "closed",
  "archived",
] as const;

export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const CONFIDENTIALITY_LEVELS = [
  "public",
  "internal",
  "confidential",
  "attorney_client_privileged",
] as const;

export type ConfidentialityLevel = (typeof CONFIDENTIALITY_LEVELS)[number];

export const RECORD_TYPES = [
  "Matter",
  "Contract",
  "Board Resolution",
  "Filing",
  "NDA",
  "Legal Memo",
  "Settlement",
] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

export interface StaffMember {
  id: string;
  name: string;
  role: "Managing Partner" | "Senior Partner" | "Associate" | "Paralegal" | "Compliance Officer";
  email: string;
  initials: string;
  department: PracticeArea;
}

export interface LegalRecord {
  id: string;
  matterNumber: string;
  title: string;
  clientName: string;
  recordType: RecordType;
  practiceArea: PracticeArea;
  status: RecordStatus;
  confidentiality: ConfidentialityLevel;
  assignedPartnerId: string;
  assignedPartnerName: string;
  jurisdiction: string;
  contractValue: number;
  filingDate: string;
  dueDate: string;
  retentionYears: number;
  version: number;
  description: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export type AuditAction =
  | "record.created"
  | "record.updated"
  | "record.archived"
  | "record.restored"
  | "record.deleted"
  | "bulk.status_updated"
  | "bulk.assigned"
  | "bulk.confidentiality_updated"
  | "bulk.archived"
  | "bulk.restored"
  | "records.exported"
  | "security.csrf_blocked"
  | "security.duplicate_prevented";

export interface FieldChange {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditAction;
  severity: "info" | "warning" | "critical";
  actorId: string;
  actorName: string;
  actorRole: string;
  targetType: "record" | "bulk" | "system";
  targetIds: string[];
  targetSummary: string;
  summary: string;
  changes: FieldChange[];
  metadata: {
    ipAddress: string;
    userAgent: string;
    csrfVerified: boolean;
    idempotencyKey?: string;
    requestId: string;
    affectedCount: number;
    batchId?: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  meta?: {
    requestId: string;
    queryMs: number;
  };
}

export interface DashboardSummary {
  totalRecords: number;
  activeMatters: number;
  underReview: number;
  pendingSignature: number;
  privilegedCount: number;
  archivedCount: number;
  upcomingDeadlines: number;
  totalPortfolioValue: number;
  auditEventsToday: number;
  auditEventsLast7d: number;
  csrfBlockedCount: number;
  duplicatesPreventedCount: number;
  byPracticeArea: Array<{ area: PracticeArea; count: number; value: number }>;
  byStatus: Array<{ status: RecordStatus; count: number }>;
  recentAudit: AuditLogEntry[];
  upcomingRecords: LegalRecord[];
}

export type BulkActionType =
  | "status"
  | "assign"
  | "confidentiality"
  | "archive"
  | "restore";

export const STATUS_LABELS: Record<RecordStatus, string> = {
  active: "Active",
  under_review: "Under Review",
  pending_signature: "Pending Signature",
  closed: "Closed",
  archived: "Archived",
};

export const CONFIDENTIALITY_LABELS: Record<ConfidentialityLevel, string> = {
  public: "Public",
  internal: "Internal",
  confidential: "Confidential",
  attorney_client_privileged: "Privileged",
};

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  "record.created": "Record Created",
  "record.updated": "Record Updated",
  "record.archived": "Record Archived",
  "record.restored": "Record Restored",
  "record.deleted": "Record Deleted",
  "bulk.status_updated": "Bulk Status Change",
  "bulk.assigned": "Bulk Reassignment",
  "bulk.confidentiality_updated": "Bulk Classification",
  "bulk.archived": "Bulk Archive",
  "bulk.restored": "Bulk Restore",
  "records.exported": "Records Exported",
  "security.csrf_blocked": "CSRF Blocked",
  "security.duplicate_prevented": "Duplicate Prevented",
};
