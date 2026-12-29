"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  History,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuditActionBadge } from "@/components/status-badges";
import { useStaff } from "@/components/staff-provider";
import { apiGet } from "@/lib/api-client";
import {
  AUDIT_ACTION_LABELS,
  AuditAction,
  AuditLogEntry,
  PaginatedResponse,
} from "@/lib/types";
import { cn, formatDateTime, formatRelativeDate } from "@/lib/utils";

const ALL_ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];

export function AuditWorkspace() {
  const { staff } = useStaff();

  const [category, setCategory] = React.useState("all");
  const [searchInput, setSearchInput] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [action, setAction] = React.useState("all");
  const [severity, setSeverity] = React.useState("all");
  const [actorId, setActorId] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(12);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [simulateError, setSimulateError] = React.useState(false);

  const [data, setData] = React.useState<PaginatedResponse<AuditLogEntry> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (category !== "all") params.set("category", category);
    if (search) params.set("search", search);
    if (action !== "all") params.set("action", action);
    if (severity !== "all") params.set("severity", severity);
    if (actorId !== "all") params.set("actorId", actorId);
    if (simulateError) params.set("simulateError", "true");

    apiGet<PaginatedResponse<AuditLogEntry>>(`/api/audit?${params.toString()}`, controller.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load audit trail.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [category, search, action, severity, actorId, page, pageSize, refreshTick, simulateError]);

  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const hasActiveFilters =
    category !== "all" ||
    Boolean(search) ||
    action !== "all" ||
    severity !== "all" ||
    actorId !== "all";

  const clearFilters = () => {
    setCategory("all");
    setSearchInput("");
    setSearch("");
    setAction("all");
    setSeverity("all");
    setActorId("all");
    setPage(1);
    setSimulateError(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Audit History
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Immutable chronological log of record mutations, bulk operations, exports, and security checks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => setSimulateError((v) => !v)}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {simulateError ? "Clear Error Test" : "Test Error State"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRefreshTick((t) => t + 1)}
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Category Tabs */}
      <Tabs
        value={category}
        onValueChange={(v) => {
          setCategory(v);
          setPage(1);
        }}
      >
        <TabsList>
          <TabsTrigger value="all">All Events</TabsTrigger>
          <TabsTrigger value="records">Record Changes</TabsTrigger>
          <TabsTrigger value="bulk">Bulk Actions</TabsTrigger>
          <TabsTrigger value="security">Security &amp; CSRF</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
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
              placeholder="Search actor, matter #, request ID, batch ID…"
              className="pl-9"
              aria-label="Search audit events"
            />
          </div>

          <div className="md:col-span-3">
            <Select
              value={action}
              onValueChange={(v) => {
                setAction(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by event type">
                <SelectValue placeholder="Event Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Event Types</SelectItem>
                {ALL_ACTIONS.map((a) => (
                  <SelectItem key={a} value={a}>
                    {AUDIT_ACTION_LABELS[a]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              value={severity}
              onValueChange={(v) => {
                setSeverity(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by severity">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              value={actorId}
              onValueChange={(v) => {
                setActorId(v);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by staff actor">
                <SelectValue placeholder="Staff Member" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Staff Members</SelectItem>
                {staff.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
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
                audit events
              </span>
            )}
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={clearFilters}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </Button>
            )}
          </div>
          <span className="hidden text-[11px] text-slate-400 sm:inline">
            Click any row to inspect field diffs, CSRF status &amp; idempotency metadata
          </span>
        </div>
      </Card>

      {/* Table Card */}
      <Card className="overflow-hidden">
        {error ? (
          <div role="alert" className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-700">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold">Unable to Load Audit Log</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() => {
                setSimulateError(false);
                setRefreshTick((t) => t + 1);
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-4" aria-busy="true">
            <Skeleton className="h-9 w-full" />
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold">No audit events found</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              No logged events match the current filter combination.
            </p>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" className="mt-5" onClick={clearFilters}>
                Clear All Filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left text-sm">
                <thead className="border-b bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="w-10 px-4 py-3">
                      <span className="sr-only">Expand</span>
                    </th>
                    <th scope="col" className="px-3 py-3">Timestamp</th>
                    <th scope="col" className="px-3 py-3">Event</th>
                    <th scope="col" className="px-3 py-3">Actor</th>
                    <th scope="col" className="px-3 py-3">Summary / Target</th>
                    <th scope="col" className="px-3 py-3">CSRF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80 bg-card">
                  {items.map((entry) => {
                    const isExpanded = expandedId === entry.id;
                    return (
                      <React.Fragment key={entry.id}>
                        <tr
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-slate-50/90",
                            isExpanded && "bg-slate-50"
                          )}
                          onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        >
                          <td className="px-4 py-3.5 align-middle">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={isExpanded ? "Collapse audit details" : "Expand audit details"}
                              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                            <div className="text-xs font-medium text-foreground tabular-nums">
                              {formatRelativeDate(entry.timestamp)}
                            </div>
                            <div className="text-[11px] text-muted-foreground tabular-nums">
                              {formatDateTime(entry.timestamp)}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 align-middle">
                            <AuditActionBadge action={entry.action} severity={entry.severity} />
                          </td>
                          <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                            <div className="text-xs font-medium text-foreground">
                              {entry.actorName}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {entry.actorRole}
                            </div>
                          </td>
                          <td className="max-w-[380px] px-3 py-3.5 align-middle">
                            <div className="truncate text-xs font-medium text-foreground">
                              {entry.summary}
                            </div>
                            <div className="truncate font-mono text-[11px] text-muted-foreground">
                              {entry.targetSummary}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                            {entry.metadata.csrfVerified ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                                Blocked
                              </span>
                            )}
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="px-6 py-4">
                              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                {/* Field Changes Diff */}
                                <div className="rounded-lg border bg-card p-3.5">
                                  <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Recorded Field Changes
                                  </h3>
                                  {entry.changes.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                      No direct field diff (security, export, or replay event).
                                    </p>
                                  ) : (
                                    <div className="space-y-2">
                                      {entry.changes.map((c, idx) => (
                                        <div
                                          key={idx}
                                          className="flex flex-wrap items-center gap-2 rounded bg-slate-50 px-2.5 py-2 text-xs"
                                        >
                                          <span className="font-semibold text-slate-800">
                                            {c.label}:
                                          </span>
                                          {c.before !== null && (
                                            <>
                                              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800 line-through">
                                                {String(c.before)}
                                              </span>
                                              <span className="text-muted-foreground">→</span>
                                            </>
                                          )}
                                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-800">
                                            {String(c.after)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Technical / Security Metadata */}
                                <div className="rounded-lg border bg-card p-3.5">
                                  <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    Request &amp; Security Metadata
                                  </h3>
                                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                    <div>
                                      <dt className="text-muted-foreground">Audit ID</dt>
                                      <dd className="font-mono font-medium">{entry.id}</dd>
                                    </div>
                                    <div>
                                      <dt className="text-muted-foreground">Request ID</dt>
                                      <dd className="font-mono font-medium">
                                        {entry.metadata.requestId}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-muted-foreground">Idempotency Key</dt>
                                      <dd className="truncate font-mono font-medium">
                                        {entry.metadata.idempotencyKey ?? "N/A"}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-muted-foreground">Batch ID</dt>
                                      <dd className="font-mono font-medium">
                                        {entry.metadata.batchId ?? "Single / N/A"}
                                      </dd>
                                    </div>
                                    <div>
                                      <dt className="text-muted-foreground">Source IP</dt>
                                      <dd className="font-mono">{entry.metadata.ipAddress}</dd>
                                    </div>
                                    <div>
                                      <dt className="text-muted-foreground">Records Affected</dt>
                                      <dd className="font-semibold tabular-nums">
                                        {entry.metadata.affectedCount}
                                      </dd>
                                    </div>
                                  </dl>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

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
                      {[12, 24, 40].map((size) => (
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
                  <nav aria-label="Audit pagination" className="flex items-center gap-1">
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
    </div>
  );
}
