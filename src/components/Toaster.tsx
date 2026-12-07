"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

// A short confirmation at the top of the screen. It lives in the root layout, so it stays on screen when the person is sent on to another page.
const EVENT = "bidcore-toast";

export function showToast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

export default function Toaster() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (e: Event) => {
      clearTimeout(timer);
      setMessage((e as CustomEvent<string>).detail);
      timer = setTimeout(() => setMessage(""), 6000);
    };
    window.addEventListener(EVENT, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, show);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex justify-center px-4 sm:justify-end">
      {message && (
        <div className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-lg">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{message}</span>
          <button type="button" onClick={() => setMessage("")} aria-label="Close message" className="text-slate-400 hover:text-slate-700">
            <X className="mt-0.5 h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
