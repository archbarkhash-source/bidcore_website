"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail } from "lucide-react";
import { rememberListingEmail } from "@/lib/listing-start";

// The "Get started" box of the Free Listing page: an e-mail address, which the Add company form then verifies with a code.
export default function FreeListingStart() {
  const router = useRouter();
  const [email, setEmail] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    rememberListingEmail(email);
    router.push("/add-company");
  }

  return (
    <form onSubmit={submit} className="flex max-w-lg flex-col gap-2 rounded-xl border-2 border-brand-accent bg-white p-2 sm:flex-row sm:items-center">
      <label className="flex flex-1 items-center gap-2 px-2">
        <Mail className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your business email"
          aria-label="Business email"
          autoComplete="email"
          className="w-full bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
      </label>
      <button className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-accent px-6 py-3 text-sm font-semibold text-white hover:bg-brand-accent-light">
        Get started
        <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}
