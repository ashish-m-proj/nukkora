import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toggleSaved } from "@/features/social/actions";
import { AddButton } from "@/features/cart/add-button";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const supabase = await createClient();
  // Filter here too: owners and admins can read more than the public can.
  const [shop, listings] = await Promise.all([
    supabase.from("shops").select("name, category, address_line, photo_path, latitude, longitude, accepting_orders, delivery_enabled, delivery_fee, min_delivery_order, delivery_radius_km")
      .eq("id", id.data).eq("status", "approved").maybeSingle(),
    supabase.from("shop_products").select("id, unit, unit_quantity, price:price_now, regular:price, photo_path, products(name)")
      .eq("shop_id", id.data).eq("is_available", true).eq("in_stock", true).is("removed_at", null),
  ]);
  if (shop.error) throw shop.error;
  if (!shop.data) notFound();
  if (listings.error) throw listings.error;
  const [reviews, user] = await Promise.all([
    supabase.from("reviews").select("rating, comment", { count: "exact" }).eq("shop_id", id.data).order("created_at", { ascending: false }).limit(100),
    supabase.auth.getClaims(),
  ]);
  if (reviews.error) throw reviews.error;
  const hours = (await supabase.from("shop_hours").select("opens, closes").eq("shop_id", id.data).maybeSingle()).data;
  const saved = user.data
    ? !!(await supabase.from("favourites").select("shop_id").eq("shop_id", id.data).eq("user_id", user.data.claims.sub).maybeSingle()).data
    : false;
  const average = reviews.data.reduce((sum, r) => sum + r.rating, 0) / (reviews.data.length || 1);
  const s = shop.data;
  const rows = listings.data
    .map((l) => ({ ...l, name: [l.products].flat()[0]?.name ?? "Product" }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unit_quantity - b.unit_quantity);
  const url = (bucket: string, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link className="underline" href="/">All shops</Link>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {s.photo_path && <img src={url("shop-photos", s.photo_path)} alt={`Front of ${s.name}`} className="aspect-video w-full rounded-lg object-cover" />}
      <div className="space-y-1">
        <h1 className="text-3xl font-extrabold">{s.name}</h1>
        <p className="capitalize">{s.category} · {s.address_line}</p>
        <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}>View on map</a>
        {hours && <p>Hours: {hours.opens.slice(0, 5)} to {hours.closes.slice(0, 5)}</p>}
        {reviews.data.length > 0 && <p>★ {average.toFixed(1)} from {reviews.count} review(s)</p>}
        <form action={toggleSaved}>
          <input type="hidden" name="shop" value={id.data} /><input type="hidden" name="saved" value={saved ? "yes" : "no"} />
          <button className="underline">{saved ? "Remove from saved shops" : "Save this shop"}</button>
        </form>
      </div>
      <p>{!s.accepting_orders ? "This shop is not taking online orders right now."
        : s.delivery_enabled ? `Pickup, or delivery within ${s.delivery_radius_km} km for ₹${s.delivery_fee}${s.min_delivery_order > 0 ? ` (minimum order ₹${s.min_delivery_order})` : ""}.`
        : "Pickup only."}</p>
      {rows.length === 0 && <p>This shop has not listed any products yet.</p>}
      <ul>
        {rows.map((l) => (
          <li key={l.id} className="flex items-center gap-4 border-b py-3">
            {l.photo_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url("product-photos", l.photo_path)} alt="" loading="lazy" className="h-16 w-16 rounded-lg object-cover" />
            ) : <div className="h-16 w-16 rounded-lg bg-ink/10" />}
            <div className="flex-1"><p className="font-bold">{l.name}</p><p>{l.unit_quantity} {l.unit}</p></div>
            <p className="font-bold">{l.price < l.regular && <s className="mr-2 font-normal">₹{l.regular}</s>}₹{Number(l.price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>
            {s.accepting_orders && <AddButton listing={l.id} name={l.name} />}
          </li>
        ))}
      </ul>
      {reviews.data.some((r) => r.comment) && (
        <section>
          <h2 className="text-xl font-bold">What customers said</h2>
          <ul>{reviews.data.filter((r) => r.comment).slice(0, 10).map((r, n) => <li key={n} className="border-b py-2">★ {r.rating} · {r.comment}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
