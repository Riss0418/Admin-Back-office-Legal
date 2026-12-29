"use client";

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  FilePenLine,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Eye,
  Globe,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  AUDIT_ACTION_LABELS,
  AuditAction,
  CONFIDENTIALITY_LABELS,
  ConfidentialityLevel,
  STATUS_LABELS,
  RecordStatus,
} from "@/lib/types";

export function StatusBadge({ status }: { status: RecordStatus }) {
  switch (status) {
    case "active":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "under_review":
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "pending_signature":
      return (
        <Badge variant="info">
          <FilePenLine className="h-3 w-3" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </Badge>
      );
    case "closed":
      return <Badge variant="neutral">{STATUS_LABELS[status]}</Badge>;
    case "archived":
      return (
        <Badge variant="neutral" className="text-slate-500 border-slate-200 bg-slate-50">
          <Archive className="h-3 w-3" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </Badge>
      );
  }
}

export function ConfidentialityBadge({ level }: { level: ConfidentialityLevel }) {
  switch (level) {
    case "attorney_client_privileged":
      return (
        <Badge variant="privileged">
          <Lock className="h-3 w-3" aria-hidden="true" />
          {CONFIDENTIALITY_LABELS[level]}
        </Badge>
      );
    case "confidential":
      return (
        <Badge variant="warning" className="bg-orange-50 text-orange-800 border-orange-200">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          {CONFIDENTIALITY_LABELS[level]}
        </Badge>
      );
    case "internal":
      return (
        <Badge variant="neutral">
          <Eye className="h-3 w-3" aria-hidden="true" />
          {CONFIDENTIALITY_LABELS[level]}
        </Badge>
      );
    case "public":
      return (
        <Badge variant="outline" className="text-slate-600">
          <Globe className="h-3 w-3" aria-hidden="true" />
          {CONFIDENTIALITY_LABELS[level]}
        </Badge>
      );
  }
}

export function AuditActionBadge({
  action,
  severity,
}: {
  action: AuditAction;
  severity: "info" | "warning" | "critical";
}) {
  const variant =
    severity === "critical"
      ? "danger"
      : severity === "warning"
      ? "warning"
      : action.startsWith("bulk.")
      ? "info"
      : "neutral";

  return (
    <Badge variant={variant}>
      {severity === "critical" && <ShieldAlert className="h-3 w-3" aria-hidden="true" />}
      {severity === "warning" && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
      {AUDIT_ACTION_LABELS[action]}
    </Badge>
  );
}
