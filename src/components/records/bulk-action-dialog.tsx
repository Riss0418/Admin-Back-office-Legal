"use client";

import * as React from "react";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStaff } from "@/components/staff-provider";
import { useGuardedMutation } from "@/hooks/use-guarded-mutation";
import { generateIdempotencyKey } from "@/lib/api-client";
import {
  BulkActionType,
  CONFIDENTIALITY_LABELS,
  CONFIDENTIALITY_LEVELS,
  ConfidentialityLevel,
  LegalRecord,
  RECORD_STATUSES,
  RecordStatus,
  STATUS_LABELS,
} from "@/lib/types";

interface BulkActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  action: BulkActionType | null;
  selectedRecords: LegalRecord[];
  onSuccess: () => void;
}

const ACTION_TITLES: Record<BulkActionType, string> = {
  status: "Update Record Status",
  assign: "Reassign Lead Partner",
  confidentiality: "Change Confidentiality Classification",
  archive: "Archive Selected Records",
  restore: "Restore Archived Records",
};

export function BulkActionDialog({
  open,
  onOpenChange,
  action,
  selectedRecords,
  onSuccess,
}: BulkActionDialogProps) {
  const { staff, activeActor } = useStaff();
  const mutation = useGuardedMutation<{ updatedCount: number; batchId: string }>();

  const [status, setStatus] = React.useState<RecordStatus>("under_review");
  const [partnerId, setPartnerId] = React.useState<string>("stf_01");
  const [confidentiality, setConfidentiality] =
    React.useState<ConfidentialityLevel>("attorney_client_privileged");
  const [reason, setReason] = React.useState("");
  const [attemptKey, setAttemptKey] = React.useState("");

  React.useEffect(() => {
    if (open) {
      mutation.resetError();
      setReason("");
      setAttemptKey(generateIdempotencyKey());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, action]);

  if (!action) return null;

  const isDestructive = action === "archive";
  const count = selectedRecords.length;
  const previewRecords = selectedRecords.slice(0, 5);
  const remainingCount = Math.max(0, count - previewRecords.length);

  const handleConfirm = async () => {
    const ids = selectedRecords.map((r) => r.id);
    const body =
      action === "status"
        ? { action, ids, status, reason: reason || undefined }
        : action === "assign"
        ? { action, ids, assignedPartnerId: partnerId, reason: reason || undefined }
        : action === "confidentiality"
        ? { action, ids, confidentiality, reason: reason || undefined }
        : { action, ids, reason: reason || undefined };

    try {
      const result = await mutation.execute({
        url: "/api/records/bulk",
        method: "POST",
        body,
        actorId: activeActor?.id,
        idempotencyKey: attemptKey,
      });

      if (!result) return; // Synchronous double-submit lock blocked repeat click

      toast.success(
        result.replayed
          ? "Duplicate bulk action prevented (idempotent replay)"
          : `Bulk action applied to ${result.data.updatedCount} record${result.data.updatedCount === 1 ? "" : "s"}`,
        {
          description: `Audit batch ${result.data.batchId} permanently recorded.`,
        }
      );

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk operation failed");
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2.5">
            {isDestructive ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <AlertDialogTitle>{ACTION_TITLES[action]}</AlertDialogTitle>
          </div>
          <AlertDialogDescription>
            You are about to modify{" "}
            <strong className="font-semibold text-foreground tabular-nums">
              {count} selected {count === 1 ? "record" : "records"}
            </strong>
            . This action is executed atomically and recorded in the immutable firm audit trail.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {/* Action-specific selector */}
        {action === "status" && (
          <div className="space-y-1.5">
            <Label htmlFor="bulk-status">New Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as RecordStatus)}>
              <SelectTrigger id="bulk-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECORD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {action === "assign" && (
          <div className="space-y-1.5">
            <Label htmlFor="bulk-partner">New Assigned Partner / Counsel</Label>
            <Select value={partnerId} onValueChange={setPartnerId}>
              <SelectTrigger id="bulk-partner">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {staff.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} — {m.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {action === "confidentiality" && (
          <div className="space-y-1.5">
            <Label htmlFor="bulk-conf">New Confidentiality Classification</Label>
            <Select
              value={confidentiality}
              onValueChange={(v) => setConfidentiality(v as ConfidentialityLevel)}
            >
              <SelectTrigger id="bulk-conf">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CONFIDENTIALITY_LEVELS.map((level) => (
                  <SelectItem key={level} value={level}>
                    {CONFIDENTIALITY_LABELS[level]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Affected records preview */}
        <div className="rounded-lg border bg-slate-50/80 p-3">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Affected Records Preview
          </div>
          <ul className="space-y-1.5 text-xs">
            {previewRecords.map((rec) => (
              <li key={rec.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-foreground">{rec.title}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {rec.matterNumber}
                </span>
              </li>
            ))}
            {remainingCount > 0 && (
              <li className="pt-1 text-[11px] font-medium text-muted-foreground">
                + {remainingCount} more record{remainingCount === 1 ? "" : "s"}
              </li>
            )}
          </ul>
        </div>

        {/* Optional compliance note */}
        <div className="space-y-1.5">
          <Label htmlFor="bulk-reason">Compliance Justification (Logged in Audit)</Label>
          <Input
            id="bulk-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Quarterly matter hygiene review approved by managing partner"
          />
        </div>

        {/* Protection readout */}
        <div className="flex items-center justify-between rounded-md border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span>CSRF + Idempotency Protected</span>
          </div>
          <span className="font-mono text-[10px] text-emerald-700">
            {attemptKey.slice(0, 13)}…
          </span>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <Button
            variant={isDestructive ? "destructive" : "default"}
            disabled={mutation.isPending}
            onClick={handleConfirm}
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {mutation.isPending
              ? "Applying Changes…"
              : isDestructive
              ? `Archive ${count} Record${count === 1 ? "" : "s"}`
              : `Confirm Update (${count})`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
