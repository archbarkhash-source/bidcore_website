"use client";

import { useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { nearestCity } from "@/lib/pincode-core";

// "Use my current location" for the directory's Location box: asks the browser for the device's position once, finds the nearest city the directory knows, fills the box with it
// (and a 25 km radius when none is chosen) and searches. The position is used in the browser only: it is not sent anywhere, saved or kept.
export default function UseMyLocation() {
  const [state, setState] = useState<"idle" | "locating">("idle");
  const [note, setNote] = useState("");
  const anchor = useRef<HTMLDivElement>(null);

  function locate() {
    if (!navigator.geolocation) {
      setNote("This browser cannot share its location. Type your city or PIN code instead.");
      return;
    }
    setState("locating");
    setNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const near = nearestCity(pos.coords.latitude, pos.coords.longitude);
        const form = anchor.current?.closest("form");
        if (!near || !form) {
          setState("idle");
          setNote("Your location is outside the cities listed here. Type your city or PIN code instead.");
          return;
        }
        const city = form.elements.namedItem("city") as HTMLInputElement | null;
        const radius = form.elements.namedItem("radius") as HTMLSelectElement | null;
        if (city) city.value = near.city;
        if (radius && !radius.value) radius.value = "25";
        form.requestSubmit();
      },
      (err) => {
        setState("idle");
        setNote(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked for this site. Allow it in the browser's address bar, then try again."
            : err.code === err.TIMEOUT
              ? "Your device took too long to find its location. Try again."
              : "Your device could not work out its location. Check that location services are on.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }, // the device's best fix, never an old one
    );
  }

  return (
    <div ref={anchor}>
      <button type="button" onClick={locate} disabled={state === "locating"} className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-accent hover:underline disabled:opacity-60">
        <LocateFixed className="h-3.5 w-3.5" aria-hidden />
        {state === "locating" ? "Finding your location…" : "Use my current location"}
      </button>
      {note && (
        <p role="status" className="mt-1 text-xs text-slate-500">
          {note}
        </p>
      )}
    </div>
  );
}
