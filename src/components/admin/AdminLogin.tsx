"use client";

import { FormEvent, useState } from "react";

// The admin sign-in: user ID and password. After a correct sign-in the page reloads and shows that admin screen.
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";

export default function AdminLogin() {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: userId, password }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        window.location.reload();
        return;
      }
      setError(j.error ?? "Sign-in did not work.");
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-sm rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-base font-semibold text-slate-900">Sign in</h2>
      <label className="mt-3 block text-sm font-medium text-slate-700">
        User ID
        <input className={input} value={userId} onChange={(e) => setUserId(e.target.value)} autoComplete="username" autoFocus required />
      </label>
      <label className="mt-3 block text-sm font-medium text-slate-700">
        Password
        <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </label>
      {error && (
        <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        Sign in
      </button>
    </form>
  );
}
