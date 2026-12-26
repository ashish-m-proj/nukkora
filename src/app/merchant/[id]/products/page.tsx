import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { setSale } from "@/features/extras/actions";
import { AddForm } from "@/features/catalogue/add-form";
import { ListingExtras } from "@/features/catalogue/listing-extras";
import { ListingRow } from "@/features/catalogue/listing-row";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  const member = await supabase.from("shop_members").select("shops(name, category, status)")
    .eq("shop_id", id.data).eq("user_id", userId).maybeSingle();
  if (member.error) throw member.error;
  const shop = [member.data?.shops].flat()[0];
  if (!shop) notFound();
  const [listings, categories, products] = await Promise.all([
    supabase.from("shop_products").select("id, product_id, unit, unit_quantity, price, is_available, photo_path, products(name), listing_stock(quantity)")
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

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link className="underline" href={`/merchant/${id.data}`}>Back to {shop.name}</Link>
        <h1 className="page-title">Products</h1>
        {shop.status !== "approved" && <p>Customers will see these only after your shop is approved.</p>}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_2fr]">
      <div className="card p-4">
      {shop.status === "suspended" ? <p>This shop is suspended, so products cannot be changed.</p> : (
        <AddForm shop={id.data} categories={categories.data} names={[...new Set(products.data.map((p) => p.name))]}
          category={categories.data.find((c) => c.slug === shop.category)?.id} />
      )}
      </div>
      <section className="space-y-3">
        <h2 className="section-title">Your list ({rows.length})</h2>
        {rows.length === 0 && <p>No products yet. Add your first one with the form.</p>}
        <ul className="grid gap-3 xl:grid-cols-2">{rows.map((l) => (
          <ListingRow key={l.id} shop={id.data} listing={l}>
            <details className="mt-3 border-t border-brand/10 pt-2 text-sm">
            <summary className="cursor-pointer font-semibold">Sale, photo and stock</summary>
            <form action={setSale} className="mt-2 flex flex-wrap items-end gap-3">
              <input type="hidden" name="shop" value={id.data} /><input type="hidden" name="listing" value={l.id} />
              <label className="label">Sale price (₹)<input className="field w-28" name="price" type="number" min="0" step="0.01" required /></label>
              <label className="label">Days (0 ends it)<input className="field w-28" name="days" type="number" min="0" max="30" defaultValue="3" required /></label>
              <button className="button-quiet">Set sale</button>
            </form>
            {shop.status !== "suspended" && <ListingExtras shop={id.data} listing={l.id} photo={l.photo} stock={l.stock} />}
            </details>
          </ListingRow>
        ))}</ul>
      </section>
      </div>
    </div>
  );
}
