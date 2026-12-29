import type { Metadata } from "next";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StaffProvider } from "@/components/staff-provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vanguard LLP — Legal Records Back-Office",
  description:
    "Corporate law firm back-office portal for managing legal matters, records, bulk actions, and immutable audit history.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <TooltipProvider delayDuration={200}>
          <StaffProvider>
            <AppShell>{children}</AppShell>
            <Toaster
              position="bottom-right"
              richColors
              closeButton
              toastOptions={{
                duration: 4500,
              }}
            />
          </StaffProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
