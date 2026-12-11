// The one request shape both profile editors send (a member's My Company and the admin's Companies screen). The caller has already decided whose company `key` is.
import "server-only";
import { parseBusiness, parseImage, parseProduct, parseProfile } from "@/lib/company-profile-core";
import { addProduct, ProfileError, removeProduct, saveBusiness, saveLogo, saveProfile } from "@/lib/company-profile";

export const MAX_PROFILE_REQUEST = 700_000; // one shrunk picture as text, with room to spare

type Answer = { status: number; body: { ok?: true; error?: string; field?: string } };

/** {action: "details", keywords, radius_km} | {action: "business", ...business details} | {action: "logo", image | null} | {action: "add_product", ...fields, image?} | {action: "remove_product", product_id} */
export async function applyProfileChange(key: string, b: Record<string, unknown>): Promise<Answer> {
  const refuse = (r: { field: string; message: string }): Answer => ({ status: 400, body: { error: r.message, field: r.field } });
  try {
    if (b.action === "details") {
      const p = parseProfile(b);
      if (!p.ok) return refuse(p);
      await saveProfile(key, p.value);
    } else if (b.action === "business") {
      const p = parseBusiness(b);
      if (!p.ok) return refuse(p);
      await saveBusiness(key, p.value);
    } else if (b.action === "logo") {
      const img = b.image === null ? null : parseImage(b.image);
      if (img && !img.ok) return refuse(img);
      await saveLogo(key, img ? img.value : null);
    } else if (b.action === "add_product") {
      const p = parseProduct(b);
      if (!p.ok) return refuse(p);
      const img = b.image ? parseImage(b.image) : null;
      if (img && !img.ok) return refuse(img);
      await addProduct(key, p.value, img ? img.value : null);
    } else if (b.action === "remove_product") {
      const id = Number(b.product_id);
      if (!Number.isInteger(id) || id < 1) return { status: 400, body: { error: "Choose a product." } };
      await removeProduct(key, id);
    } else {
      return { status: 400, body: { error: "Unknown action." } };
    }
    return { status: 200, body: { ok: true } };
  } catch (e) {
    if (e instanceof ProfileError) return { status: e.status, body: { error: e.message } };
    return { status: 503, body: { error: "The change could not be saved right now. Please try again." } };
  }
}
