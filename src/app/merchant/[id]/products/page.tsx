import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { setSale } from "@/features/extras/actions";
import { aisles } from "@/features/catalogue/aisles";
import { saveAisle } from "@/features/catalogue/aisle-actions";
import { Starter } from "@/features/catalogue/starter";
import { AddForm } from "@/features/catalogue/add-form";
import { ListingExtras } from "@/features/catalogue/listing-extras";
import { ListingRow } from "@/features/catalogue/listing-row";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; show?: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  const member = await supabase.from("shop_members").select("shops(name, category, status)")
    .eq("shop_id", id.data).eq("user_id", userId).maybeSingle();
  if (member.error) throw member.error;
  const shop = [member.data?.shops].flat()[0];
  if (!shop) notFound();
  const [listings, categories, products] = await Promise.all([
    supabase.from("shop_products").select("id, product_id, unit, unit_quantity, price, is_available, in_stock, photo_path, aisle, products(name), listing_stock(quantity)")
      .eq("shop_id", id.data).is("removed_at", null),
    supabase.from("categories").select("id, slug, name").order("name"),
    supabase.from("products").select("name").or(`status.eq.approved,created_by_shop.eq.${id.data}`).order("name").limit(500),
  ]);
  if (listings.error) throw listings.error;
  if (categories.error) throw categories.error;
  if (products.error) throw products.error;
  const rows = listings.data
    .map((l) => ({
      ...l,
      name: [l.products].flat()[0]?.name ?? "Product",
      stock: [l.listing_stock].flat()[0]?.quantity ?? null,
      photo: l.photo_path && supabase.storage.from("product-photos").getPublicUrl(l.photo_path).data.publicUrl,
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unit_quantity - b.unit_quantity);

  const asked = await searchParams;
  const q = String(asked.q ?? "").trim().toLowerCase();
  const show = asked.show ?? "";
  const low = (r: (typeof rows)[number]) => !r.in_stock || (r.stock !== null && r.stock <= 5);
  const shown = rows.filter((r) => r.name.toLowerCase().includes(q) && (show !== "low" || low(r)) && (show !== "hidden" || !r.is_available));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link className="underline" href={`/merchant/${id.data}`}>Back to {shop.name}</Link>
        <h1 className="page-title">Products</h1>
        {shop.status !== "approved" && <p>Customers will see these only after your shop is approved.</p>}
      </div>
      <details className="card p-4" open={rows.length === 0}>
      <summary className="cursor-pointer font-bold text-brand">Add a product</summary>
      <div className="mt-4 max-w-xl">
      {shop.status === "suspended" ? <p>This shop is suspended, so products cannot be changed.</p> : (
        <AddForm shop={id.data} categories={categories.data} names={[...new Set(products.data.map((p) => p.name))]}
          category={categories.data.find((c) => c.slug === shop.category)?.id} />
      )}
      </div>
      </details>
      {shop.status !== "suspended" && categories.data.filter((c) => c.slug === shop.category).map((c) => <Starter key={c.id} shop={id.data} category={c.id} slug={c.slug} />)}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Your products ({rows.length})</h2>
          <form role="search" className="flex gap-2"><input className="field !py-2 text-sm" type="search" name="q" defaultValue={q} aria-label="Search your products" placeholder="Search your products" /><button className="button-quiet">Search</button></form>
        </div>
        <nav aria-label="Stock filter" className="flex gap-2 text-sm font-bold">
          {([["", `All ${rows.length}`], ["low", `Low stock ${rows.filter(low).length}`], ["hidden", `Hidden ${rows.filter((r) => !r.is_available).length}`]] as const).map(([v, label]) => <Link key={label} href={v ? `?show=${v}` : "?"} className={`flex min-h-11 items-center rounded-lg border border-brand/20 px-3 ${show === v ? "bg-brand text-paper" : "bg-paper"}`}>{label}</Link>)}
        </nav>
        {rows.length > 0 && shown.length === 0 && <p>No products match this view.</p>}
        {rows.length === 0 && <p>No products yet. Add your first one above.</p>}
        <ul className="grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">{shown.map((l) => (
          <ListingRow key={l.id} shop={id.data} listing={l}>
            <form action={saveAisle} className="mt-3 flex items-center gap-2 text-sm"><input type="hidden" name="shop" value={id.data} /><input type="hidden" name="listing" value={l.id} />
              <select key={l.aisle} className="field !py-2" name="aisle" defaultValue={l.aisle ?? ""} aria-label={`Aisle for ${l.name}`}><option value="">No aisle</option>{(aisles[shop.category] ?? []).map((a) => <option key={a}>{a}</option>)}</select>
              <button className="button-quiet">Set aisle</button></form>
            <details className="mt-3 border-t border-brand/10 pt-2 text-sm">
            <summary className="cursor-pointer font-semibold">Sale, photo and stock</summary>
            <form action={setSale} className="mt-2 flex flex-wrap items-end gap-3">
              <input type="hidden" name="shop" value={id.data} /><input type="hidden" name="listing" value={l.id} />
              <label className="label">Sale price (₹)<input className="field w-28" name="price" type="number" min="0" step="0.01" required /></label>
              <label className="label">Days<input className="field w-28" name="days" type="number" min="1" max="30" defaultValue="3" required /></label>
              <button className="button-quiet">Set sale</button>
            </form>
            <form action={setSale} className="mt-2"><input type="hidden" name="shop" value={id.data} /><input type="hidden" name="listing" value={l.id} /><input type="hidden" name="price" value="0" /><input type="hidden" name="days" value="0" /><button className="button-quiet">End sale</button></form>
            {shop.status !== "suspended" && <ListingExtras shop={id.data} listing={l.id} photo={l.photo} stock={l.stock} />}
            </details>
          </ListingRow>
        ))}</ul>
      </section>
    </div>
  );
}
