"use client";

import * as React from "react";
import {
  Calendar,
  FileText,
  History,
  Pencil,
  ShieldCheck,
  UserCheck,
  Building2,
  Globe,
  Clock,
} from "lucide-react";
import {
  Dialog,
  SheetContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AuditActionBadge,
  ConfidentialityBadge,
  StatusBadge,
} from "@/components/status-badges";
import { apiGet } from "@/lib/api-client";
import { AuditLogEntry, LegalRecord } from "@/lib/types";
import { formatCurrency, formatDateTime, formatShortDate } from "@/lib/utils";

interface RecordDetailDrawerProps {
  recordId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (record: LegalRecord) => void;
}

export function RecordDetailDrawer({
  recordId,
  open,
  onOpenChange,
  onEdit,
}: RecordDetailDrawerProps) {
  const [record, setRecord] = React.useState<LegalRecord | null>(null);
  const [history, setHistory] = React.useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !recordId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    apiGet<{ record: LegalRecord; history: AuditLogEntry[] }>(
      `/api/records/${recordId}`,
      controller.signal
    )
      .then((res) => {
        setRecord(res.record);
        setHistory(res.history);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load record details");
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [open, recordId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex h-full flex-col">
          <div className="border-b px-6 py-5 pr-12">
            {loading || !record ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-6 w-3/4" />
              </div>
            ) : (
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    {record.matterNumber}
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">v{record.version}</span>
                  <StatusBadge status={record.status} />
                  <ConfidentialityBadge level={record.confidentiality} />
                </div>
                <DialogTitle className="pt-1 font-serif text-xl">{record.title}</DialogTitle>
                <DialogDescription>{record.clientName}</DialogDescription>
              </DialogHeader>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
              >
                {error}
              </div>
            )}

            {loading && (
              <div className="space-y-4">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            )}

            {!loading && record && (
              <Tabs defaultValue="details">
                <TabsList className="w-full justify-start">
                  <TabsTrigger value="details" className="gap-1.5">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Details
                  </TabsTrigger>
                  <TabsTrigger value="audit" className="gap-1.5">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Audit Trail ({history.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-5 pt-2">
                  <p className="text-sm leading-relaxed text-slate-700">{record.description}</p>

                  <div className="grid grid-cols-1 gap-3 rounded-lg border bg-slate-50/70 p-4 sm:grid-cols-2">
                    <MetaItem
                      icon={Building2}
                      label="Practice Area"
                      value={record.practiceArea}
                    />
                    <MetaItem icon={FileText} label="Record Type" value={record.recordType} />
                    <MetaItem
                      icon={UserCheck}
                      label="Assigned Partner"
                      value={record.assignedPartnerName}
                    />
                    <MetaItem icon={Globe} label="Jurisdiction" value={record.jurisdiction} />
                    <MetaItem
                      icon={Calendar}
                      label="Filing Date"
                      value={formatShortDate(record.filingDate)}
                    />
                    <MetaItem
                      icon={Clock}
                      label="Due / Review Date"
                      value={formatShortDate(record.dueDate)}
                    />
                    <MetaItem
                      icon={ShieldCheck}
                      label="Retention Policy"
                      value={`${record.retentionYears} years`}
                    />
                    <MetaItem
                      icon={FileText}
                      label="Matter Value"
                      value={formatCurrency(record.contractValue)}
                      mono
                    />
                  </div>

                  {record.tags.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Tags
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {record.tags.map((tag) => (
                          <Badge key={tag} variant="outline">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-lg border p-3.5 text-xs text-muted-foreground space-y-1">
                    <div>
                      Created by <span className="font-medium text-foreground">{record.createdBy}</span>{" "}
                      on {formatDateTime(record.createdAt)}
                    </div>
                    <div>
                      Last updated by{" "}
                      <span className="font-medium text-foreground">{record.updatedBy}</span> on{" "}
                      {formatDateTime(record.updatedAt)}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="audit" className="pt-2">
                  {history.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                      No audit events logged specifically for this record yet.
                    </div>
                  ) : (
                    <ol className="relative space-y-4 border-l border-border pl-5">
                      {history.map((entry) => (
                        <li key={entry.id} className="relative">
                          <span
                            className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary"
                            aria-hidden="true"
                          />
                          <div className="rounded-lg border bg-card p-3.5 shadow-subtle space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <AuditActionBadge action={entry.action} severity={entry.severity} />
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {formatDateTime(entry.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-foreground">{entry.summary}</p>
                            <div className="text-[11px] text-muted-foreground">
                              By <span className="font-medium text-slate-700">{entry.actorName}</span>{" "}
                              ({entry.actorRole})
                            </div>
                            {entry.changes.length > 0 && (
                              <div className="mt-2 space-y-1 rounded bg-slate-50 p-2 text-[11px]">
                                {entry.changes.map((c, idx) => (
                                  <div key={idx} className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-slate-700">{c.label}:</span>
                                    {c.before !== null && (
                                      <>
                                        <span className="line-through text-rose-700">
                                          {String(c.before)}
                                        </span>
                                        <span className="text-muted-foreground">→</span>
                                      </>
                                    )}
                                    <span className="font-medium text-emerald-800">
                                      {String(c.after)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </div>

          {record && !loading && (
            <div className="flex items-center justify-end gap-2 border-t bg-slate-50/70 px-6 py-3.5">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  onOpenChange(false);
                  onEdit(record);
                }}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit Record
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Dialog>
  );
}

function MetaItem({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className={`text-sm font-medium text-foreground ${mono ? "tabular-nums" : ""}`}>
        {value}
      </div>
    </div>
  );
}
