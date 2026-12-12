"use client";

import { useEffect, useState } from "react";

export interface SessionUser {
  name: string;
  companyName: string;
  tenderTrialStartedAt: string | null;
}

const CHANGE_EVENT = "bidcore-session-change";

export function notifySessionChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export interface SessionInfo {
  user: SessionUser | null | undefined; // undefined = still loading, null = signed out
  admin: boolean; // the website admin is signed in (see /admin/tenders)
  tcUser: boolean; // an existing Tender Connect user (free trial or linked company account)
}

// Every component that asks for the session (the header, each company card...) shares one request while it is in flight, instead of making one each.
let inflight: Promise<Record<string, unknown>> | null = null;
function fetchSession(): Promise<Record<string, unknown>> {
  if (!inflight) {
    inflight = fetch("/api/session", { cache: "no-store" })
      .then((r) => r.json() as Promise<Record<string, unknown>>)
      .finally(() => setTimeout(() => (inflight = null), 300));
  }
  return inflight;
}

export function useSessionInfo(): SessionInfo {
  const [info, setInfo] = useState<SessionInfo>({ user: undefined, admin: false, tcUser: false });

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchSession()
        .then((d) => !cancelled && setInfo({ user: (d.user as SessionUser | null) ?? null, admin: d.admin === true, tcUser: d.tcUser === true }))
        .catch(() => !cancelled && setInfo({ user: null, admin: false, tcUser: false }));

    load();
    window.addEventListener(CHANGE_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(CHANGE_EVENT, load);
    };
  }, []);

  return info;
}

// undefined = still loading, null = signed out
export function useSession(): SessionUser | null | undefined {
  return useSessionInfo().user;
}
