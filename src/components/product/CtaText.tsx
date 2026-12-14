"use client";

import { useSession } from "@/lib/use-session";

// A button's words: a signed-in visitor sees the next step (`signedInLabel`) instead of "sign up". The page stays the same for everyone and cacheable; the words change once the session is known.
export default function CtaText({ label, signedInLabel }: { label: string; signedInLabel?: string }) {
  const user = useSession();
  return <>{signedInLabel && user ? signedInLabel : label}</>;
}
