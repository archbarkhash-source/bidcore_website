"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

// The cover of a company page: one picture, or a slideshow of up to five that moves on by itself, stops while the visitor points at it, and can be stepped with the arrows or dots.
// A visitor who asked their system for less motion gets no automatic change.
const EVERY_MS = 5000;

export default function CoverSlideshow({ images, alt, className = "" }: { images: string[]; alt: string; className?: string }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = images.length;
  const index = n ? at % n : 0;

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setAt((i) => (i + 1) % n), EVERY_MS);
    return () => clearInterval(t);
  }, [n, paused]);

  return (
    <div
      className={`group relative overflow-hidden bg-gradient-to-br from-slate-800 to-slate-500 ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      role={n > 1 ? "group" : undefined}
      aria-roledescription={n > 1 ? "slideshow" : undefined}
      aria-label={n > 1 ? `${alt}, ${n} pictures` : undefined}
    >
      {images.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- served from this site's database
        <img
          key={src}
          src={src}
          alt={i === index ? `${alt}${n > 1 ? ` (${i + 1} of ${n})` : ""}` : ""}
          aria-hidden={i !== index}
          loading={i === 0 ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${i === index ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      {n > 1 && (
        <>
          <button type="button" aria-label="Previous picture" onClick={() => setAt(index - 1 + n)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1.5 text-white opacity-0 transition-opacity hover:bg-black/60 focus:opacity-100 group-hover:opacity-100">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" aria-label="Next picture" onClick={() => setAt(index + 1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1.5 text-white opacity-0 transition-opacity hover:bg-black/60 focus:opacity-100 group-hover:opacity-100">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, i) => (
              <button key={i} type="button" aria-label={`Show picture ${i + 1}`} aria-current={i === index} onClick={() => setAt(i)} className={`h-2 w-2 rounded-full ${i === index ? "bg-white" : "bg-white/50 hover:bg-white/80"}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
