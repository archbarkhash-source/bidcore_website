"use client";

import { useEffect } from "react";
import { ATTRIBUTION_COOKIE, mergeAttribution, parseAttribution, readAttribution } from "@/lib/acquisition-core";

// Remembers, for 30 days, how a visitor reached the site: the first page they opened and when, the ?src= / ?ref= / utm_ tags of the link, and the site they came from. When they sign up,
// the admin's acquisition dashboard shows it. A later link that names its source replaces the source (never the first page or time). Nothing is sent anywhere until the person signs up.
export default function AttributionCapture() {
  useEffect(() => {
    const fresh = readAttribution(window.location.search, document.referrer, window.location.hostname, window.location.pathname);
    const old = document.cookie.split("; ").find((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`));
    let existing = parseAttribution(null);
    try {
      existing = old ? parseAttribution(decodeURIComponent(old.slice(ATTRIBUTION_COOKIE.length + 1))) : existing;
    } catch {
      /* a damaged cookie is replaced */
    }
    const next = mergeAttribution(existing, fresh);
    if (next === existing && old) return; // nothing new to remember
    document.cookie = `${ATTRIBUTION_COOKIE}=${encodeURIComponent(JSON.stringify(next))}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
  }, []);
  return null;
}
