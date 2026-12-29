"use client";

import * as React from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  FileSearch,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
  X,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfidentialityBadge, StatusBadge } from "@/components/status-badges";
import { useStaff } from "@/components/staff-provider";
import { useGuardedMutation } from "@/hooks/use-guarded-mutation";
import { apiGet } from "@/lib/api-client";
import {
  BulkActionType,
  CONFIDENTIALITY_LABELS,
  CONFIDENTIALITY_LEVELS,
  LegalRecord,
  PRACTICE_AREAS,
  PaginatedResponse,
  RECORD_STATUSES,
  STATUS_LABELS,
} from "@/lib/types";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";
import { RecordFormDialog } from "./record-form-dialog";
import { RecordDetailDrawer } from "./record-detail-drawer";
import { BulkActionDialog } from "./bulk-action-dialog";

type SortField =
  | "matterNumber"
  | "title"
  | "clientName"
  | "practiceArea"
  | "status"
  | "contractValue"
  | "dueDate"
  | "updatedAt";

export function RecordsWorkspace() {
  const { staff, activeActor } = useStaff();
  const exportMutation = useGuardedMutation<{ filename: string; csv: string; count: number }>();

  // Server-side query state
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [practiceArea, setPracticeArea] = React.useState("all");
  const [confidentiality, setConfidentiality] = React.useState("all");
  const [assignedPartnerId, setAssignedPartnerId] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<SortField>("updatedAt");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  const [simulateError, setSimulateError] = React.useState(false);

  // Data state
  const [data, setData] = React.useState<PaginatedResponse<LegalRecord> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  // Selection state (stores full record objects for cross-page awareness)
  const [selectedMap, setSelectedMap] = React.useState<Map<string, LegalRecord>>(new Map());

  // Dialog / Drawer states
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRecord, setEditingRecord] = React.useState<LegalRecord | null>(null);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [bulkAction, setBulkAction] = React.useState<BulkActionType | null>(null);
  const [bulkOpen, setBulkOpen] = React.useState(false);

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch records from API whenever server-side params change
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sortBy,
      sortDir,
    });
    if (search) params.set("search", search);
    if (status !== "all") params.set("status", status);
    if (practiceArea !== "all") params.set("practiceArea", practiceArea);
    if (confidentiality !== "all") params.set("confidentiality", confidentiality);
    if (assignedPartnerId !== "all") params.set("assignedPartnerId", assignedPartnerId);
    if (simulateError) params.set("simulateError", "true");

    apiGet<PaginatedResponse<LegalRecord>>(`/api/records?${params.toString()}`, controller.signal)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load legal records.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    page,
    pageSize,
    search,
    status,
    practiceArea,
    confidentiality,
    assignedPartnerId,
    sortBy,
    sortDir,
    refreshTick,
    simulateError,
  ]);

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  const hasActiveFilters =
    Boolean(search) ||
    status !== "all" ||
    practiceArea !== "all" ||
    confidentiality !== "all" ||
    assignedPartnerId !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setPracticeArea("all");
    setConfidentiality("all");
    setAssignedPartnerId("all");
    setPage(1);
    setSimulateError(false);
  };

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir(field === "dueDate" || field === "matterNumber" ? "asc" : "desc");
    }
    setPage(1);
  };

  const visibleIds = items.map((r) => r.id);
  const selectedOnPage = visibleIds.filter((id) => selectedMap.has(id)).length;
  const allVisibleSelected = items.length > 0 && selectedOnPage === items.length;
  const someVisibleSelected = selectedOnPage > 0 && !allVisibleSelected;

  const toggleSelectAllVisible = () => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const rec of items) next.set(rec.id, rec);
      }
      return next;
    });
  };

  const toggleRow = (rec: LegalRecord) => {
    setSelectedMap((prev) => {
      const next = new Map(prev);
      if (next.has(rec.id)) next.delete(rec.id);
      else next.set(rec.id, rec);
      return next;
    });
  };

  const selectedRecords = Array.from(selectedMap.values());

  const openBulkDialog = (action: BulkActionType) => {
    setBulkAction(action);
    setBulkOpen(true);
  };

  const handleExport = async (onlySelected: boolean) => {
    try {
      const ids = onlySelected ? selectedRecords.map((r) => r.id) : undefined;
      const result = await exportMutation.execute({
        url: "/api/records/export",
        method: "POST",
        body: { ids },
        actorId: activeActor?.id,
      });
      if (!result) return;

      const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.data.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${result.data.count} records`, {
        description: "Export event recorded in the audit trail.",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV");
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />;
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Legal Records
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-side paginated registry of matters, contracts, filings, and board resolutions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport(false)}
            disabled={exportMutation.isPending}
          >
            {exportMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingRecord(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Record
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search matter #, title, client, partner, tag…"
              className="pl-9"
              aria-label="Search legal records"
            />
          </div>

          <div className="md:col-span-2">
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {RECORD_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={practiceArea}
              onValueChange={(v) => {
                setPracticeArea(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by practice area">
                <SelectValue placeholder="Practice Area" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Practice Areas</SelectItem>
                {PRACTICE_AREAS.map((area) => (
                  <SelectItem key={area} value={area}>
                    {area}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={confidentiality}
              onValueChange={(v) => {
                setConfidentiality(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by confidentiality">
                <SelectValue placeholder="Confidentiality" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                {CONFIDENTIALITY_LEVELS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {CONFIDENTIALITY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={assignedPartnerId}
              onValueChange={(v) => {
                setAssignedPartnerId(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by assigned partner">
                <SelectValue placeholder="Partner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Partners</SelectItem>
                {staff.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-2">
            {pagination && !loading && (
              <span className="tabular-nums">
                Showing{" "}
                <strong className="font-semibold text-foreground">
                  {pagination.total === 0
                    ? 0
                    : (pagination.page - 1) * pagination.pageSize + 1}
                  –{Math.min(pagination.page * pagination.pageSize, pagination.total)}
                </strong>{" "}
                of <strong className="font-semibold text-foreground">{pagination.total}</strong>{" "}
                records
              </span>
            )}
            {data?.meta && !loading && (
              <span className="hidden text-[11px] text-slate-400 sm:inline tabular-nums">
                · Server query {data.meta.queryMs}ms
              </span>
            )}
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 px-2 text-[11px]",
                simulateError ? "text-rose-700 hover:text-rose-800" : "text-muted-foreground"
              )}
              onClick={() => setSimulateError((v) => !v)}
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {simulateError ? "Clear Error Test" : "Test Error State"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setRefreshTick((t) => t + 1)}
              aria-label="Refresh records"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* Bulk Action Bar (Contextual when rows are selected) */}
      {selectedRecords.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="sticky top-[72px] z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary px-4 py-3 text-primary-foreground shadow-elevated"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-400 px-2 text-xs font-bold text-slate-950 tabular-nums">
              {selectedRecords.length}
            </span>
            <span className="text-sm font-medium">
              {selectedRecords.length === 1 ? "1 record selected" : `${selectedRecords.length} records selected`}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMap(new Map())}
              className="text-xs text-slate-300 underline-offset-4 hover:text-white hover:underline"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openBulkDialog("status")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Status
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openBulkDialog("assign")}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Assign
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openBulkDialog("confidentiality")}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Classify
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleExport(true)}
              disabled={exportMutation.isPending}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openBulkDialog("restore")}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => openBulkDialog("archive")}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </Button>
          </div>
        </div>
      )}

      {/* Main Data Table Card */}
      <Card className="overflow-hidden">
        {error ? (
          /* Error State */
          <div role="alert" className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              Unable to Load Records
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
            <div className="mt-5 flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSimulateError(false);
                  setRefreshTick((t) => t + 1);
                }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry Request
              </Button>
            </div>
          </div>
        ) : loading ? (
          /* Loading State */
          <div className="p-4 space-y-3" aria-busy="true" aria-label="Loading records">
            <Skeleton className="h-9 w-full" />
            {Array.from({ length: Math.min(pageSize, 8) }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <FileSearch className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              No matching legal records
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {hasActiveFilters
                ? "Try adjusting your search keywords or clearing one or more active filters."
                : "Get started by creating the first matter or contract record."}
            </p>
            <div className="mt-5 flex items-center gap-2">
              {hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear All Filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingRecord(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create Record
                </Button>
              )}
            </div>
          </div>
        ) : (
          /* Server-side Paginated Table */
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead className="border-b bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="w-11 px-4 py-3">
                      <Checkbox
                        checked={
                          allVisibleSelected
                            ? true
                            : someVisibleSelected
                            ? "indeterminate"
                            : false
                        }
                        onCheckedChange={toggleSelectAllVisible}
                        aria-label="Select all records on this page"
                      />
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("matterNumber")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Matter # <SortIcon field="matterNumber" />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("title")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Record / Client <SortIcon field="title" />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("practiceArea")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Practice Area <SortIcon field="practiceArea" />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Status <SortIcon field="status" />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Privilege
                    </th>
                    <th scope="col" className="px-3 py-3">
                      Partner
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort("contractValue")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Value <SortIcon field="contractValue" />
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort("dueDate")}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Due <SortIcon field="dueDate" />
                      </button>
                    </th>
                    <th scope="col" className="w-12 px-3 py-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80 bg-card">
                  {items.map((rec) => {
                    const selected = selectedMap.has(rec.id);
                    return (
                      <tr
                        key={rec.id}
                        className={cn(
                          "transition-colors hover:bg-slate-50/90",
                          selected && "bg-indigo-50/50 hover:bg-indigo-50/70"
                        )}
                      >
                        <td className="px-4 py-3.5 align-middle">
                          <Checkbox
                            checked={selected}
                            onCheckedChange={() => toggleRow(rec)}
                            aria-label={`Select ${rec.matterNumber} ${rec.title}`}
                          />
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() => setDetailId(rec.id)}
                            className="font-mono text-xs font-semibold text-primary hover:underline"
                          >
                            {rec.matterNumber}
                          </button>
                          <div className="text-[11px] text-muted-foreground">{rec.recordType}</div>
                        </td>
                        <td className="max-w-[290px] px-3 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() => setDetailId(rec.id)}
                            className="block truncate text-left font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {rec.title}
                          </button>
                          <div className="truncate text-xs text-muted-foreground">
                            {rec.clientName}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 align-middle text-xs text-slate-700 whitespace-nowrap">
                          {rec.practiceArea}
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="px-3 py-3.5 align-middle">
                          <ConfidentialityBadge level={rec.confidentiality} />
                        </td>
                        <td className="px-3 py-3.5 align-middle text-xs text-slate-700 whitespace-nowrap">
                          {rec.assignedPartnerName}
                        </td>
                        <td className="px-3 py-3.5 text-right align-middle font-medium text-xs tabular-nums text-foreground whitespace-nowrap">
                          {formatCurrency(rec.contractValue)}
                        </td>
                        <td className="px-3 py-3.5 align-middle text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                          {formatShortDate(rec.dueDate)}
                        </td>
                        <td className="px-3 py-3.5 text-right align-middle">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Actions for ${rec.matterNumber}`}
                              >
                                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setDetailId(rec.id)}>
                                <Eye className="h-4 w-4" aria-hidden="true" />
                                View Details &amp; Audit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditingRecord(rec);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                                Edit Record
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedMap(new Map([[rec.id, rec]]));
                                  openBulkDialog(rec.status === "archived" ? "restore" : "archive");
                                }}
                                className={
                                  rec.status === "archived"
                                    ? "text-emerald-700 focus:text-emerald-800"
                                    : "text-rose-700 focus:text-rose-800"
                                }
                              >
                                {rec.status === "archived" ? (
                                  <>
                                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                                    Restore Record
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-4 w-4" aria-hidden="true" />
                                    Archive Record
                                  </>
                                )}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Server-side Pagination Controls */}
            {pagination && (
              <div className="flex flex-col gap-3 border-t bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Rows per page</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => {
                      setPageSize(Number(v));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="h-8 w-[72px]" aria-label="Rows per page">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 30, 50].map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Page <strong className="font-semibold text-foreground">{pagination.page}</strong>{" "}
                    of{" "}
                    <strong className="font-semibold text-foreground">
                      {pagination.totalPages}
                    </strong>
                  </span>
                  <nav aria-label="Pagination" className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!pagination.hasPrev}
                      onClick={() => setPage(1)}
                      aria-label="First page"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!pagination.hasPrev}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!pagination.hasNext}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={!pagination.hasNext}
                      onClick={() => setPage(pagination.totalPages)}
                      aria-label="Last page"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </nav>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Create / Edit Dialog */}
      <RecordFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        record={editingRecord}
        onSuccess={() => setRefreshTick((t) => t + 1)}
      />

      {/* Detail & Per-Record Audit Drawer */}
      <RecordDetailDrawer
        recordId={detailId}
        open={Boolean(detailId)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        onEdit={(rec) => {
          setEditingRecord(rec);
          setFormOpen(true);
        }}
      />

      {/* Bulk Action Confirmation Dialog */}
      <BulkActionDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        action={bulkAction}
        selectedRecords={selectedRecords}
        onSuccess={() => {
          setSelectedMap(new Map());
          setRefreshTick((t) => t + 1);
        }}
      />
    </div>
  );
}
