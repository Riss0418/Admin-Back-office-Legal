"use client";

import * as React from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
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
import {
  CONFIDENTIALITY_LABELS,
  CONFIDENTIALITY_LEVELS,
  ConfidentialityLevel,
  LegalRecord,
  PRACTICE_AREAS,
  PracticeArea,
  RECORD_STATUSES,
  RECORD_TYPES,
  RecordStatus,
  RecordType,
  STATUS_LABELS,
} from "@/lib/types";
import { generateIdempotencyKey } from "@/lib/api-client";

interface RecordFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: LegalRecord | null;
  onSuccess: () => void;
}

export function RecordFormDialog({
  open,
  onOpenChange,
  record,
  onSuccess,
}: RecordFormDialogProps) {
  const isEditing = Boolean(record);
  const { staff, activeActor } = useStaff();
  const mutation = useGuardedMutation<{ record: LegalRecord }>();

  const [title, setTitle] = React.useState("");
  const [clientName, setClientName] = React.useState("");
  const [recordType, setRecordType] = React.useState<RecordType>("Contract");
  const [practiceArea, setPracticeArea] = React.useState<PracticeArea>("Corporate Governance");
  const [status, setStatus] = React.useState<RecordStatus>("active");
  const [confidentiality, setConfidentiality] =
    React.useState<ConfidentialityLevel>("confidential");
  const [assignedPartnerId, setAssignedPartnerId] = React.useState("stf_01");
  const [jurisdiction, setJurisdiction] = React.useState("Mumbai, Maharashtra");
  const [contractValue, setContractValue] = React.useState("500000");
  const [filingDate, setFilingDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [retentionYears, setRetentionYears] = React.useState("7");
  const [description, setDescription] = React.useState("");
  const [tagsInput, setTagsInput] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});
  const [attemptKey, setAttemptKey] = React.useState<string>("");

  React.useEffect(() => {
    if (!open) return;
    mutation.resetError();
    setFieldErrors({});
    setAttemptKey(generateIdempotencyKey());

    if (record) {
      setTitle(record.title);
      setClientName(record.clientName);
      setRecordType(record.recordType);
      setPracticeArea(record.practiceArea);
      setStatus(record.status);
      setConfidentiality(record.confidentiality);
      setAssignedPartnerId(record.assignedPartnerId);
      setJurisdiction(record.jurisdiction);
      setContractValue(String(record.contractValue));
      setFilingDate(record.filingDate);
      setDueDate(record.dueDate);
      setRetentionYears(String(record.retentionYears));
      setDescription(record.description);
      setTagsInput(record.tags.join(", "));
      setReason("");
    } else {
      setTitle("");
      setClientName("");
      setRecordType("Contract");
      setPracticeArea("Corporate Governance");
      setStatus("active");
      setConfidentiality("confidential");
      setAssignedPartnerId(activeActor?.id ?? "stf_01");
      setJurisdiction("Mumbai, Maharashtra");
      setContractValue("500000");
      setFilingDate(new Date().toISOString().slice(0, 10));
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setDueDate(d.toISOString().slice(0, 10));
      setRetentionYears("7");
      setDescription("");
      setTagsInput("");
      setReason("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);

    const payload = {
      title,
      clientName,
      recordType,
      practiceArea,
      status,
      confidentiality,
      assignedPartnerId,
      jurisdiction,
      contractValue: Number(contractValue || 0),
      filingDate,
      dueDate,
      retentionYears: Number(retentionYears || 7),
      description,
      tags,
      ...(isEditing && record ? { version: record.version, reason: reason || undefined } : {}),
    };

    try {
      const result = await mutation.execute({
        url: isEditing && record ? `/api/records/${record.id}` : "/api/records",
        method: isEditing ? "PATCH" : "POST",
        body: payload,
        actorId: activeActor?.id,
        idempotencyKey: attemptKey,
      });

      if (!result) return; // Blocked duplicate click

      toast.success(
        result.replayed
          ? "Duplicate submission prevented (idempotent replay)"
          : isEditing
          ? `Updated ${result.data.record.matterNumber}`
          : `Created ${result.data.record.matterNumber}`,
        {
          description: isEditing
            ? "Changes saved and recorded in audit history."
            : "New legal record added to the firm registry.",
        }
      );

      onOpenChange(false);
      onSuccess();
    } catch (err) {
      const details = (err as { details?: Record<string, string[]> })?.details;
      if (details && typeof details === "object") {
        setFieldErrors(details);
      }
      toast.error(err instanceof Error ? err.message : "Failed to save record");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing && record ? `Edit ${record.matterNumber}` : "Create Legal Record"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "All field changes are diffed and permanently logged in the audit trail."
              : "Register a new matter, contract, filing, or board resolution in the firm back-office."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="rec-title">Record Title *</Label>
              <Input
                id="rec-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Series B Stock Purchase Agreement"
                aria-invalid={Boolean(fieldErrors.title)}
              />
              {fieldErrors.title && (
                <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-client">Client Name *</Label>
              <Input
                id="rec-client"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Sahyadri Holdings Pvt. Ltd."
                aria-invalid={Boolean(fieldErrors.clientName)}
              />
              {fieldErrors.clientName && (
                <p className="text-xs text-destructive">{fieldErrors.clientName[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-jurisdiction">Jurisdiction *</Label>
              <Input
                id="rec-jurisdiction"
                required
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
                placeholder="e.g. Mumbai, Maharashtra"
              />
              {fieldErrors.jurisdiction && (
                <p className="text-xs text-destructive">{fieldErrors.jurisdiction[0]}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-type">Record Type</Label>
              <Select value={recordType} onValueChange={(v) => setRecordType(v as RecordType)}>
                <SelectTrigger id="rec-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECORD_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-area">Practice Area</Label>
              <Select value={practiceArea} onValueChange={(v) => setPracticeArea(v as PracticeArea)}>
                <SelectTrigger id="rec-area">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRACTICE_AREAS.map((area) => (
                    <SelectItem key={area} value={area}>
                      {area}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-status">Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as RecordStatus)}>
                <SelectTrigger id="rec-status">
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

            <div className="space-y-1.5">
              <Label htmlFor="rec-conf">Confidentiality Level</Label>
              <Select
                value={confidentiality}
                onValueChange={(v) => setConfidentiality(v as ConfidentialityLevel)}
              >
                <SelectTrigger id="rec-conf">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONFIDENTIALITY_LEVELS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CONFIDENTIALITY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-partner">Assigned Partner</Label>
              <Select value={assignedPartnerId} onValueChange={setAssignedPartnerId}>
                <SelectTrigger id="rec-partner">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {staff.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-value">Matter / Contract Value (INR)</Label>
              <Input
                id="rec-value"
                type="number"
                min={0}
                step="1000"
                value={contractValue}
                onChange={(e) => setContractValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-filing">Filing Date</Label>
              <Input
                id="rec-filing"
                type="date"
                required
                value={filingDate}
                onChange={(e) => setFilingDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-due">Due / Review Date</Label>
              <Input
                id="rec-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-retention">Retention Period (Years)</Label>
              <Input
                id="rec-retention"
                type="number"
                min={1}
                max={99}
                value={retentionYears}
                onChange={(e) => setRetentionYears(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-tags">Tags (comma-separated)</Label>
              <Input
                id="rec-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="cross-border, diligence, q1-closing"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="rec-desc">Summary / Notes</Label>
              <Textarea
                id="rec-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of the legal record, governing law, or special instructions…"
              />
            </div>

            {isEditing && (
              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="rec-reason">Audit Note / Reason for Change (Optional)</Label>
                <Input
                  id="rec-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Extended closing date per opposing counsel request"
                />
              </div>
            )}
          </div>

          {mutation.error && (
            <div
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              {mutation.error.message}
            </div>
          )}

          <div className="flex items-center justify-between rounded-md border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Protected with signed CSRF token &amp; double-submit lock</span>
            </div>
            <span className="hidden font-mono text-[10px] text-emerald-700 sm:inline">
              Key: {attemptKey.slice(0, 8)}…
            </span>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {mutation.isPending
                ? isEditing
                  ? "Saving Changes…"
                  : "Creating Record…"
                : isEditing
                ? "Save Changes"
                : "Create Record"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
