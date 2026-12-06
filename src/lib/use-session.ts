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
}

export function useSessionInfo(): SessionInfo {
  const [info, setInfo] = useState<SessionInfo>({ user: undefined, admin: false });

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch("/api/session")
        .then((r) => r.json())
        .then((d) => !cancelled && setInfo({ user: d.user ?? null, admin: d.admin === true }))
        .catch(() => !cancelled && setInfo({ user: null, admin: false }));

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
