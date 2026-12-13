// The one request shape both profile editors send (a member's My Company and the admin's Companies screen). The caller has already decided whose company `key` is.
import "server-only";
import { parseBusiness, parseImage, parseProduct, parseProfile, parseProject } from "@/lib/company-profile-core";
import { addCoverSlide, addProduct, addProject, ProfileError, removeCoverSlide, removeProduct, removeProject, saveBusiness, saveCover, saveLogo, saveProfile, updateProduct, updateProject } from "@/lib/company-profile";

export const MAX_PROFILE_REQUEST = 700_000; // one shrunk picture as text, with room to spare

type Answer = { status: number; body: { ok?: true; error?: string; field?: string } };

/** {action: "details", keywords, radius_km} | {action: "business", ...business details} | {action: "cover", image | null} | {action: "cover_add", image} | {action: "cover_remove", image_id} | {action: "add_project", title, location, year, description, image?} | {action: "remove_project", project_id} | {action: "update_project", project_id, ...fields, image?: picture | null (null removes it; absent keeps it)} | {action: "update_product", product_id, ...fields, image?} | {action: "logo", image | null} | {action: "add_product", ...fields, image?} | {action: "remove_product", product_id} */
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
    } else if (b.action === "cover") {
      const img = b.image === null ? null : parseImage(b.image);
      if (img && !img.ok) return refuse(img);
      await saveCover(key, img ? img.value : null);
    } else if (b.action === "cover_add") {
      const img = parseImage(b.image);
      if (!img.ok) return refuse(img);
      await addCoverSlide(key, img.value);
    } else if (b.action === "cover_remove") {
      if (typeof b.image_id !== "string" || !/^[0-9a-f-]{36}$/.test(b.image_id)) return { status: 400, body: { error: "Choose a cover picture." } };
      await removeCoverSlide(key, b.image_id);
    } else if (b.action === "add_project") {
      const p = parseProject(b);
      if (!p.ok) return refuse(p);
      const img = b.image ? parseImage(b.image) : null;
      if (img && !img.ok) return refuse(img);
      await addProject(key, p.value, img ? img.value : null);
    } else if (b.action === "remove_project") {
      const id = Number(b.project_id);
      if (!Number.isInteger(id) || id < 1) return { status: 400, body: { error: "Choose a project." } };
      await removeProject(key, id);
    } else if (b.action === "update_project" || b.action === "update_product") {
      const isProject = b.action === "update_project";
      const id = Number(isProject ? b.project_id : b.product_id);
      if (!Number.isInteger(id) || id < 1) return { status: 400, body: { error: isProject ? "Choose a project." : "Choose a product." } };
      const img = b.image === undefined ? undefined : b.image === null ? null : parseImage(b.image);
      if (img && !img.ok) return refuse(img);
      const image = img === undefined || img === null ? img : img.value;
      if (isProject) {
        const p = parseProject(b);
        if (!p.ok) return refuse(p);
        await updateProject(key, id, p.value, image);
      } else {
        const p = parseProduct(b);
        if (!p.ok) return refuse(p);
        await updateProduct(key, id, p.value, image);
      }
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
