import "server-only";
import { randomUUID } from "node:crypto";
import { Storage, type Bucket } from "@google-cloud/storage";
import { FILE_ROUTE, KEY_RE, checkUpload, type UploadPurpose } from "./upload-rules";

// Marketplace uploads (company logos, product brochures) live in Google Cloud Storage, in the same bucket the BidcoreAI backend already uses, under their own prefix.
// Settings (same names as the BidcoreAI backend, set in the host environment, never committed):
//   GCS_BUCKET                          the bucket
//   GOOGLE_APPLICATION_CREDENTIALS_JSON service-account key as a JSON string (or use GOOGLE_APPLICATION_CREDENTIALS / the platform's default credentials)
// The bucket stays private: files are streamed through /api/marketplace/files/<key>, and only the reference (that path) is saved in the database.

const PREFIX = "website-marketplace/";

export function uploadsConfigured(): boolean {
  return Boolean(process.env.GCS_BUCKET && (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS));
}

let cached: Bucket | null = null;
function bucket(): Bucket {
  if (cached) return cached;
  if (!uploadsConfigured()) throw new Error("File uploads are not configured (GCS_BUCKET and credentials)");
  const json = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const storage = new Storage(json ? { credentials: JSON.parse(json) } : {});
  cached = storage.bucket(process.env.GCS_BUCKET!);
  return cached;
}

/** Validate (from the bytes) and store a file; returns the path to save in the database. */
export async function saveUpload(companyId: string, purpose: UploadPurpose, bytes: Uint8Array): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const check = checkUpload(purpose, bytes);
  if (!check.ok) return check;
  const key = `${companyId}/${purpose}/${randomUUID()}.${check.ext}`;
  if (!KEY_RE.test(key)) return { ok: false, error: "Invalid company." };
  await bucket().file(PREFIX + key).save(Buffer.from(bytes), { contentType: check.mime, resumable: false, metadata: { cacheControl: "public, max-age=31536000, immutable" } });
  return { ok: true, path: FILE_ROUTE + key };
}

export async function openFile(key: string) {
  if (!KEY_RE.test(key)) return null;
  const file = bucket().file(PREFIX + key);
  const [exists] = await file.exists();
  if (!exists) return null;
  const [meta] = await file.getMetadata();
  return { stream: file.createReadStream(), contentType: String(meta.contentType ?? "application/octet-stream"), size: Number(meta.size ?? 0) };
}
