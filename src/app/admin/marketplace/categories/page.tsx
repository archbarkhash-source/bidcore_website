import type { Metadata } from "next";
import AdminShell, { smallBtn } from "@/components/marketplace/AdminShell";
import { Field, inputClass, primaryBtn } from "@/components/marketplace/ui";
import { db } from "@/lib/db";
import { saveCategory, seedDefaultCategories } from "@/lib/marketplace/admin-actions";
import { requireAdmin } from "@/lib/marketplace/auth";
import type { AttributeDef } from "@/lib/marketplace/constants";

export const metadata: Metadata = { title: "Categories | Marketplace admin", robots: { index: false, follow: false } };

const attrText = (v: unknown) =>
  (Array.isArray(v) ? (v as AttributeDef[]) : []).map((a) => [a.label, a.type, a.unit ?? "", (a.options ?? []).join(", ")].join(" | ").replace(/( \| )+$/, "")).join("\n");

export default async function AdminCategories({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin("/admin/marketplace/categories");
  const sp = await searchParams;
  const cats = await db.marketplaceCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { listings: true } } } });
  const roots = cats.filter((c) => !c.parentId);
  const ordered = roots.flatMap((r) => [r, ...cats.filter((c) => c.parentId === r.id)]);

  return (
    <AdminShell active="categories" title="Categories" sp={sp}>
      {cats.length === 0 && (
        <form action={seedDefaultCategories} className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p>No categories exist yet. Add the 12 standard marketplace categories, their subcategories and specification fields; you can then edit all of them.</p>
          <button className={`${primaryBtn} mt-3`}>Add default categories</button>
        </form>
      )}
      <div className="space-y-3">
        {ordered.map((c) => (
          <details key={c.id} className={`rounded-lg border border-slate-200 bg-white ${c.parentId ? "ml-8" : ""}`}>
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-medium text-slate-900">{c.name} <span className="font-normal text-slate-400">/{c.slug} · {c.kind} · order {c.sortOrder}{!c.active ? " · hidden" : ""}</span></span>
              <span className="text-xs text-slate-500">{c._count.listings} listings</span>
            </summary>
            <CategoryForm c={c} parents={roots.filter((r) => r.id !== c.id)} />
          </details>
        ))}
      </div>
      <details className="mt-6 rounded-lg border border-slate-200 bg-white" open={cats.length === 0 ? false : undefined}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-900">+ New category</summary>
        <CategoryForm parents={roots} />
      </details>
      <p className="mt-4 text-xs text-slate-500">Specification fields: one per line as <code>Label | text/number/select | unit | option, option</code>. Subcategories without their own fields inherit the parent&apos;s. A category with listings should be hidden rather than renamed to something unrelated.</p>
    </AdminShell>
  );
}

function CategoryForm({ c, parents }: { c?: { id: string; name: string; slug: string; kind: string; parentId: string | null; sortOrder: number; active: boolean; description: string | null; attributes: unknown }; parents: { id: string; name: string }[] }) {
  return (
    <form action={saveCategory} className="space-y-3 border-t border-slate-100 p-4 text-sm">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name *"><input name="name" required defaultValue={c?.name} className={inputClass} /></Field>
        <Field label="URL slug"><input name="slug" defaultValue={c?.slug} className={inputClass} /></Field>
        <Field label="Display order"><input name="sortOrder" type="number" defaultValue={c?.sortOrder ?? 0} className={inputClass} /></Field>
        <Field label="For"><select name="kind" defaultValue={c?.kind ?? "both"} className={inputClass}><option value="product">Products</option><option value="service">Services</option><option value="both">Both</option></select></Field>
        <Field label="Parent category"><select name="parentId" defaultValue={c?.parentId ?? ""} className={inputClass}><option value="">Top level</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <label className="flex items-end gap-2 pb-2"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> Visible</label>
      </div>
      <Field label="Description"><input name="description" defaultValue={c?.description ?? ""} className={inputClass} /></Field>
      <Field label="Specification fields"><textarea name="attributes" rows={4} defaultValue={attrText(c?.attributes)} className={`${inputClass} font-mono`} /></Field>
      <button className={smallBtn}>{c ? "Save category" : "Create category"}</button>
    </form>
  );
}
