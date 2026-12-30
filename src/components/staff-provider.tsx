"use client";

import * as React from "react";
import { apiGet, fetchCsrfToken } from "@/lib/api-client";
import { StaffMember } from "@/lib/types";

interface StaffContextValue {
  staff: StaffMember[];
  activeActor: StaffMember | null;
  setActiveActorId: (id: string) => void;
  csrfReady: boolean;
  csrfFingerprint: string;
}

const DEFAULT_STAFF: StaffMember = {
  id: "stf_01",
  name: "Ananya Deshmukh",
  role: "Managing Partner",
  email: "a.deshmukh@vanguardllp.in",
  initials: "AD",
  department: "M&A",
};

const StaffContext = React.createContext<StaffContextValue>({
  staff: [DEFAULT_STAFF],
  activeActor: DEFAULT_STAFF,
  setActiveActorId: () => {},
  csrfReady: false,
  csrfFingerprint: "",
});

export function StaffProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = React.useState<StaffMember[]>([DEFAULT_STAFF]);
  const [activeActorId, setActiveActorId] = React.useState<string>("stf_01");
  const [csrfReady, setCsrfReady] = React.useState(false);
  const [csrfFingerprint, setCsrfFingerprint] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;

    // Fetch staff directory
    apiGet<{ items: StaffMember[] }>("/api/staff")
      .then((res) => {
        if (!cancelled && res.items.length > 0) {
          setStaff(res.items);
        }
      })
      .catch(() => {
        // Fallback keeps default managing partner
      });

    // Warm up CSRF signed double-submit cookie & token
    fetchCsrfToken(false)
      .then((token) => {
        if (!cancelled) {
          setCsrfReady(true);
          setCsrfFingerprint(token.slice(0, 8));
        }
      })
      .catch(() => {
        if (!cancelled) setCsrfReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeActor = React.useMemo(
    () => staff.find((s) => s.id === activeActorId) ?? staff[0] ?? DEFAULT_STAFF,
    [staff, activeActorId]
  );

  return (
    <StaffContext.Provider
      value={{ staff, activeActor, setActiveActorId, csrfReady, csrfFingerprint }}
    >
      {children}
    </StaffContext.Provider>
  );
}

export function useStaff() {
  return React.useContext(StaffContext);
}
