"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileText,
  History,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Briefcase,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditActionBadge, StatusBadge } from "@/components/status-badges";
import { apiGet } from "@/lib/api-client";
import { DashboardSummary, STATUS_LABELS } from "@/lib/types";
import { formatCurrency, formatRelativeDate, formatShortDate } from "@/lib/utils";

export function DashboardOverview() {
  const [data, setData] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiGet<DashboardSummary>("/api/dashboard", controller.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load dashboard summary.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [tick]);

  if (error) {
    return (
      <Card className="p-10 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-rose-600" />
        <h2 className="mt-3 text-base font-semibold">Dashboard Unavailable</h2>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setTick((t) => t + 1)}>
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Executive Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time snapshot of corporate matters, privileged records, and compliance audit activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/audit">
              <History className="h-4 w-4" aria-hidden="true" />
              View Audit Log
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/records">
              Manage Records
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          loading={loading}
          title="Active Matters"
          value={data ? String(data.activeMatters) : "—"}
          subtitle={data ? `${data.totalRecords} total records in registry` : ""}
          icon={Briefcase}
          tone="default"
        />
        <KpiCard
          loading={loading}
          title="Under Review / Signature"
          value={data ? String(data.underReview + data.pendingSignature) : "—"}
          subtitle={
            data
              ? `${data.underReview} reviewing · ${data.pendingSignature} pending sign`
              : ""
          }
          icon={Clock}
          tone="warning"
        />
        <KpiCard
          loading={loading}
          title="Privileged Records"
          value={data ? String(data.privilegedCount) : "—"}
          subtitle={data ? `${formatCurrency(data.totalPortfolioValue)} active value` : ""}
          icon={Lock}
          tone="indigo"
        />
        <KpiCard
          loading={loading}
          title="Audit Events (7d)"
          value={data ? String(data.auditEventsLast7d) : "—"}
          subtitle={
            data
              ? `${data.csrfBlockedCount} CSRF blocked · ${data.duplicatesPreventedCount} dupes stopped`
              : ""
          }
          icon={ShieldCheck}
          tone="emerald"
        />
      </div>

      {/* Two-Column Analytics + Upcoming */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Practice Area Distribution */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Records by Practice Area</CardTitle>
              <CardDescription>Distribution across corporate law departments</CardDescription>
            </div>
            <Link
              href="/records"
              className="text-xs font-medium text-primary hover:underline"
            >
              Browse all
            </Link>
          </CardHeader>
          <CardContent>
            {loading || !data ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-3.5">
                {data.byPracticeArea.map((row) => {
                  const pct = Math.max(
                    8,
                    Math.round((row.count / Math.max(1, data.totalRecords)) * 100)
                  );
                  return (
                    <div key={row.area} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{row.area}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {row.count} matters · {formatCurrency(row.value)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${pct * 2.5 > 100 ? 100 : pct * 2.5}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Deadlines */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Upcoming Deadlines</CardTitle>
              <CardDescription>Next active matters requiring staff action</CardDescription>
            </div>
            <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            {loading || !data ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <ul className="divide-y divide-border/80">
                {data.upcomingRecords.map((rec) => (
                  <li key={rec.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <Link
                        href="/records"
                        className="block truncate text-sm font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {rec.title}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono">{rec.matterNumber}</span>
                        <span>·</span>
                        <span className="truncate">{rec.clientName}</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right space-y-1">
                      <div className="text-xs font-semibold tabular-nums text-foreground">
                        {formatShortDate(rec.dueDate)}
                      </div>
                      <StatusBadge status={rec.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown + Recent Audit Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Portfolio Status</CardTitle>
            <CardDescription>Lifecycle stage breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !data ? (
              <Skeleton className="h-44 w-full" />
            ) : (
              <div className="space-y-3">
                {data.byStatus.map((s) => (
                  <div
                    key={s.status}
                    className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">{STATUS_LABELS[s.status]}</span>
                    <span className="font-semibold tabular-nums text-foreground">{s.count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Audit &amp; Security Events</CardTitle>
              <CardDescription>Latest writes verified by CSRF &amp; Idempotency checks</CardDescription>
            </div>
            <Link href="/audit" className="text-xs font-medium text-primary hover:underline">
              Full history
            </Link>
          </CardHeader>
          <CardContent>
            {loading || !data ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <ul className="divide-y divide-border/80">
                {data.recentAudit.slice(0, 6).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <AuditActionBadge action={entry.action} severity={entry.severity} />
                        <span className="truncate text-xs font-medium text-foreground">
                          {entry.summary}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {entry.actorName} ({entry.actorRole}) · {entry.targetSummary}
                      </div>
                    </div>
                    <div className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                      {formatRelativeDate(entry.timestamp)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  loading,
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
}: {
  loading: boolean;
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "default" | "warning" | "indigo" | "emerald";
}) {
  const iconStyles = {
    default: "bg-slate-100 text-primary",
    warning: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
  }[tone];

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            {loading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                {value}
              </p>
            )}
          </div>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconStyles}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
        {loading ? (
          <Skeleton className="mt-3 h-3 w-36" />
        ) : (
          <p className="mt-2.5 text-xs text-muted-foreground">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}
