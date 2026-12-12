"use client";

import { useEffect } from "react";
import { ATTRIBUTION_COOKIE, hasSignal, parseAttribution, readAttribution } from "@/lib/acquisition-core";

// Remembers, for 30 days, how a visitor reached the site (the ?src= / ?ref= of the link, or the site they came from), so that when they sign up the admin can see which channel
// brought them. A link that names its source replaces an earlier note; a plain referrer only fills an empty one. Nothing is sent anywhere until the person signs up.
export default function AttributionCapture() {
  useEffect(() => {
    const a = readAttribution(window.location.search, document.referrer, window.location.hostname);
    if (!hasSignal(a)) return;
    const had = document.cookie.split("; ").some((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`) && hasSignal(parseAttribution(decodeURIComponent(c.slice(ATTRIBUTION_COOKIE.length + 1)))));
    if (had && !(a.src || a.ref)) return;
    document.cookie = `${ATTRIBUTION_COOKIE}=${encodeURIComponent(JSON.stringify(a))}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
  }, []);
  return null;
}
