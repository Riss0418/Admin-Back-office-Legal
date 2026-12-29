"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Scale,
  ShieldCheck,
  X,
  ChevronDown,
  Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useStaff } from "@/components/staff-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/records", label: "Legal Records", icon: FileText, exact: false },
  { href: "/audit", label: "Audit History", icon: History, exact: false },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { staff, activeActor, setActiveActorId, csrfReady, csrfFingerprint } = useStaff();

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-primary text-primary-foreground">
      {/* Brand mark */}
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brass text-brass-foreground shadow-sm">
          <Scale className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="font-serif text-[17px] font-semibold leading-tight tracking-tight text-white">
            Vanguard LLP
          </div>
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-300/85">
            Records Office
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-5">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Back-Office
        </div>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass",
                active
                  ? "bg-white/12 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/7 hover:text-white"
              )}
            >
              <Icon
                className={cn("h-4 w-4 shrink-0", active ? "text-amber-400" : "text-slate-400")}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Security badge footer */}
      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-white/5 p-3 ring-1 ring-white/10">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>CSRF &amp; Idempotency Active</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300/80">
            Every write action uses HMAC double-submit tokens and idempotent keys.
          </p>
          {csrfReady && (
            <div className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Token: {csrfFingerprint}…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 flex-col shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
              <span className="font-medium text-foreground">Vanguard &amp; Sterling LLP</span>
              <span aria-hidden="true">/</span>
              <span>
                {pathname === "/"
                  ? "Executive Overview"
                  : pathname.startsWith("/records")
                  ? "Matter & Record Management"
                  : "Audit & Security Trail"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex",
                    csrfReady
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{csrfReady ? "Write Protection On" : "Securing…"}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Signed double-submit CSRF cookie + Idempotency-Key enforced on all writes.
              </TooltipContent>
            </Tooltip>

            {/* Staff Role Switcher (attributes actions in Audit History) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-9 gap-2.5 pl-2 pr-2.5"
                  aria-label="Switch active staff profile"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {activeActor?.initials ?? "EV"}
                  </span>
                  <span className="hidden text-left leading-tight md:block">
                    <span className="block text-xs font-semibold text-foreground">
                      {activeActor?.name}
                    </span>
                    <span className="block text-[10px] text-muted-foreground">
                      {activeActor?.role}
                    </span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Acting Staff Member</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {staff.map((member) => (
                  <DropdownMenuItem
                    key={member.id}
                    onClick={() => setActiveActorId(member.id)}
                    className={cn(
                      "flex items-center gap-2.5 py-2",
                      member.id === activeActor?.id && "bg-accent"
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-800">
                      {member.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-foreground">
                        {member.name}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {member.role} · {member.department}
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
