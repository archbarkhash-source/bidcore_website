// What may be uploaded, checked from the file's own bytes (never from the browser-supplied type or name). Pure, so it is shared by the upload route and its tests.

export type UploadPurpose = "logo" | "brochure";

export const UPLOAD_RULES: Record<UploadPurpose, { maxBytes: number; mimes: Record<string, string>; label: string }> = {
  logo: { maxBytes: 1 * 1024 * 1024, mimes: { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }, label: "PNG, JPG or WebP up to 1 MB" },
  brochure: { maxBytes: 10 * 1024 * 1024, mimes: { "application/pdf": "pdf" }, label: "PDF up to 10 MB" },
};

/** The real type of the bytes, or null when it is not one we ever accept (SVG and anything with active content is deliberately absent). */
export function sniffMime(b: Uint8Array): string | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (b.length >= 8 && at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (b.length >= 3 && at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (b.length >= 12 && at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  if (b.length >= 5 && at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  return null;
}

export type UploadCheck = { ok: true; mime: string; ext: string } | { ok: false; error: string };

export function checkUpload(purpose: UploadPurpose, bytes: Uint8Array): UploadCheck {
  const rule = UPLOAD_RULES[purpose];
  if (bytes.length === 0) return { ok: false, error: "The file is empty." };
  if (bytes.length > rule.maxBytes) return { ok: false, error: `The file is too large. Allowed: ${rule.label}.` };
  const mime = sniffMime(bytes);
  const ext = mime ? rule.mimes[mime] : undefined;
  if (!mime || !ext) return { ok: false, error: `That file type is not accepted. Allowed: ${rule.label}.` };
  return { ok: true, mime, ext };
}

/** Public path of a stored file; the object key is  <companyId>/<purpose>/<random>.<ext>  under the marketplace prefix. */
export const FILE_ROUTE = "/api/marketplace/files/";
export const KEY_RE = /^[a-z0-9]{20,40}\/(logo|brochure)\/[a-f0-9-]{36}\.(png|jpg|webp|pdf)$/;

/** A stored-file reference is accepted only when it points at a file of this company and purpose, or (as a fallback while uploads are not set up) is a plain https link. */
export function acceptFileRef(value: string, companyId: string, purpose: UploadPurpose): string | null {
  const v = value.trim();
  if (!v) return null;
  if (v.startsWith(FILE_ROUTE)) {
    const key = v.slice(FILE_ROUTE.length);
    return KEY_RE.test(key) && key.startsWith(`${companyId}/${purpose}/`) ? v : null;
  }
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
