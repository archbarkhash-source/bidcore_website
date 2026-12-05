"use client";

import { useState } from "react";
import { UPLOAD_RULES, type UploadPurpose } from "@/lib/marketplace/upload-rules";
import { inputClass } from "./ui";

// Uploads a logo or brochure to /api/marketplace/upload and keeps the returned path in a text field that is submitted with the form. The field can also be typed into
// (a web address), which is the fallback while file storage is not set up.
export default function FileUpload({ name, companyId, purpose, defaultValue, label }: { name: string; companyId: string; purpose: UploadPurpose; defaultValue?: string | null; label: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [state, setState] = useState<"idle" | "uploading">("idle");
  const [message, setMessage] = useState("");
  const rule = UPLOAD_RULES[purpose];

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMessage("");
    if (file.size > rule.maxBytes) {
      setMessage(`The file is too large. Allowed: ${rule.label}.`);
      return;
    }
    setState("uploading");
    const fd = new FormData();
    fd.set("companyId", companyId);
    fd.set("purpose", purpose);
    fd.set("file", file);
    try {
      const res = await fetch("/api/marketplace/upload", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.path) {
        setValue(json.path);
        setMessage("Uploaded. Save the form to keep it.");
      } else setMessage(json.error ?? "The upload failed.");
    } catch {
      setMessage("Network problem. Please try again.");
    }
    setState("idle");
  }

  const isImage = purpose === "logo" && value;
  return (
    <div>
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        {isImage && (
          // eslint-disable-next-line @next/next/no-img-element -- preview of the file just uploaded
          <img src={value} alt="" className="h-12 w-12 rounded-md border border-slate-200 bg-white object-contain" />
        )}
        <label className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-500">
          {state === "uploading" ? "Uploading…" : value ? "Replace file" : "Upload file"}
          <input type="file" className="sr-only" disabled={state === "uploading"} accept={Object.keys(rule.mimes).join(",")} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {value && (
          <button type="button" onClick={() => setValue("")} className="text-sm text-slate-500 hover:text-red-600">
            Remove
          </button>
        )}
      </div>
      <input name={name} value={value} onChange={(e) => setValue(e.target.value)} placeholder="or paste a web address (https://)" className={`${inputClass} mt-2`} aria-label={`${label} address`} />
      <p className="mt-1 text-xs text-slate-500">Allowed: {rule.label}.</p>
      {message && (
        <p role="status" className="mt-1 text-xs font-medium text-slate-700">
          {message}
        </p>
      )}
    </div>
  );
}
