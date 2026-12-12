"use client";

import { useState } from "react";
import LoginForm from "@/components/LoginForm";
import SignInForm from "@/components/SignInForm";

// One page for signing in and for joining. The email comes first: a member gets the one-time code; an email with no account moves on to the sign-up details
// (name, role, company), with the email already filled in, and the same one-time code at the end.
export default function AccessForm({ next, joinNext }: { next: string; joinNext?: string }) {
  const [newEmail, setNewEmail] = useState<string | null>(null);
  if (newEmail === null) return <LoginForm next={next} onNoAccount={setNewEmail} />;
  return (
    <div>
      <p className="mb-6 rounded-md bg-slate-100 px-4 py-3 text-sm text-slate-700">
        There is no account for <span className="font-semibold">{newEmail}</span> yet. Add a few details to create your free account.{" "}
        <button type="button" onClick={() => setNewEmail(null)} className="font-medium text-brand-accent underline">
          Use a different email
        </button>
      </p>
      <SignInForm intent="company" next={joinNext} initialEmail={newEmail} />
    </div>
  );
}
