"use client";

import { FormEvent, useState } from "react";

// The admin sign-in: user ID and password. After a correct sign-in the page reloads and shows that admin screen. "Forgot password" e-mails a code to the owner's address (set on the
// host, so it is never typed here); the code and a new password then replace the old password.
const input = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-700";
type Mode = "signin" | "code" | "done";

export default function AdminLogin() {
  const [mode, setMode] = useState<Mode>("signin");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [again, setAgain] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(url: string, payload: Record<string, unknown>): Promise<{ ok: boolean; j: Record<string, unknown> & { error?: string } }> {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      return { ok: r.ok, j: await r.json().catch(() => ({})) };
    } catch {
      return { ok: false, j: { error: "That did not work. Check your connection and try again." } };
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const { ok, j } = await post("/api/admin/login", { user_id: userId, password });
    if (ok) {
      window.location.reload();
      return;
    }
    setError(j.error ?? "Sign-in did not work.");
    setPassword("");
  }

  async function askCode() {
    const { ok, j } = await post("/api/admin/password-reset", { action: "request" });
    if (!ok) return setError(j.error ?? "The code could not be sent.");
    setSentTo(String(j.sentTo ?? "the owner's address"));
    setPassword("");
    setMode("code");
  }

  async function setNew(e: FormEvent) {
    e.preventDefault();
    if (password !== again) return setError("The two passwords are not the same.");
    const { ok, j } = await post("/api/admin/password-reset", { action: "confirm", code, password });
    if (!ok) return setError(j.error ?? "The password could not be changed.");
    setPassword("");
    setAgain("");
    setCode("");
    setMode("done");
  }

  const errorBox = error && (
    <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      {error}
    </p>
  );

  if (mode === "code")
    return (
      <form onSubmit={setNew} className="mt-6 max-w-sm rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Set a new password</h2>
        <p className="mt-2 text-sm text-slate-600">
          A code was e-mailed to <b>{sentTo}</b>. It works for 15 minutes.
        </p>
        <label className="mt-3 block text-sm font-medium text-slate-700">
          Code from the e-mail
          <input className={input} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={20} autoFocus required />
        </label>
        <label className="mt-3 block text-sm font-medium text-slate-700">
          New password
          <input className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={200} required />
        </label>
        <label className="mt-3 block text-sm font-medium text-slate-700">
          New password again
          <input className={input} type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={8} maxLength={200} required />
        </label>
        <p className="mt-1 text-xs text-slate-500">At least 8 characters. A few words with numbers is easy to remember.</p>
        {errorBox}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            Save the new password
          </button>
          <button type="button" disabled={busy} className="text-sm text-slate-600 underline underline-offset-2" onClick={askCode}>
            Send a new code
          </button>
          <button type="button" className="text-sm text-slate-600 underline underline-offset-2" onClick={() => { setError(""); setMode("signin"); }}>
            Back to sign in
          </button>
        </div>
      </form>
    );

  if (mode === "done")
    return (
      <div className="mt-6 max-w-sm rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold text-slate-900">Your password was changed</h2>
        <p role="status" className="mt-2 text-sm text-emerald-800">Sign in with the new password.</p>
        <button type="button" className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white" onClick={() => setMode("signin")}>
          Go to sign in
        </button>
      </div>
    );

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
      {errorBox}
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          Sign in
        </button>
        <button type="button" disabled={busy} className="text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900" onClick={askCode}>
          Forgot password?
        </button>
      </div>
    </form>
  );
}
