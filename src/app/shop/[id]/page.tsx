import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toggleSaved } from "@/features/social/actions";
import { AddButton } from "@/features/cart/add-button";
import { rupees } from "@/lib/money";
import { openNow } from "@/lib/hours";
import { CartBar } from "@/features/cart/cart-bar";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string | string[] }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const supabase = await createClient();
  // Filter here too: owners and admins can read more than the public can.
  const [shop, listings] = await Promise.all([
    supabase.from("shops").select("name, category, address_line, photo_path, latitude, longitude, accepting_orders, delivery_enabled, delivery_fee, min_delivery_order, delivery_radius_km")
      .eq("id", id.data).eq("status", "approved").maybeSingle(),
    supabase.from("shop_products").select("id, unit, unit_quantity, price:price_now, regular:price, photo_path, aisle, products(name)")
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
  const hours = (await supabase.from("shop_hours").select("opens, closes, days").eq("shop_id", id.data).maybeSingle()).data;
  const saved = user.data
    ? !!(await supabase.from("favourites").select("shop_id").eq("shop_id", id.data).eq("user_id", user.data.claims.sub).maybeSingle()).data
    : false;
  const average = reviews.data.reduce((sum, r) => sum + r.rating, 0) / (reviews.data.length || 1);
  const s = shop.data;
  const rows = listings.data
    .map((l) => ({ ...l, name: [l.products].flat()[0]?.name ?? "Product" }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unit_quantity - b.unit_quantity);
  const url = (bucket: string, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;

  const asked = (await searchParams).q;
  const q = typeof asked === "string" ? asked.trim().slice(0, 60) : "";
  const shown = q ? rows.filter((l) => l.name.toLowerCase().includes(q.toLowerCase())) : rows;
  const groups = [...new Set(shown.map((l) => l.aisle ?? "Other"))].sort((a, b) => Number(a === "Other") - Number(b === "Other") || a.localeCompare(b));
  const offers = q ? [] : rows.filter((l) => l.price < l.regular);
  const basket = user.data ? (await supabase.from("cart_items").select("shop_product_id, quantity").eq("user_id", user.data.claims.sub)).data : null;
  const inCart = basket?.reduce((t, i) => t + i.quantity, 0) ?? 0;
  const open = hours ? openNow(hours) : null;

  const product = (l: (typeof rows)[number]) => (
    <li key={l.id} className="flex min-w-0 flex-col gap-2">
      {l.photo_path ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url("product-photos", l.photo_path)} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-paper object-cover" />
      ) : <div className="grid aspect-square place-items-center rounded-xl bg-cream font-serif text-5xl text-brand">{l.name.charAt(0)}</div>}
      <div className="flex-1">
        <h3 className="font-bold leading-tight">{l.name}</h3>
        <p className="text-sm text-ink/60">{l.unit_quantity} {l.unit}</p>
      </div>
      <p className="font-serif text-xl font-bold text-brand">{rupees(l.price)} {l.price < l.regular && <s className="font-sans text-sm font-normal text-ink/50">{rupees(l.regular)}</s>}</p>
      {s.accepting_orders && <AddButton listing={l.id} name={l.name} quantity={basket?.find((i) => i.shop_product_id === l.id)?.quantity} />}
    </li>
  );
  const grid = "mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3";

  return (
    <div className="space-y-8">
      <Link className="inline-block text-sm font-semibold underline" href="/">All shops</Link>
      <header className="grid overflow-hidden rounded-2xl bg-brand text-paper md:grid-cols-[3fr_2fr]">
        {s.photo_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url("shop-photos", s.photo_path)} alt={`Front of ${s.name}`} className="h-56 w-full object-cover md:h-full md:min-h-80" />
        ) : <div aria-hidden="true" className="grid h-40 place-items-center bg-cream font-serif text-8xl font-bold text-brand md:h-full md:min-h-80">{s.name.charAt(0)}</div>}
        <div className="flex flex-col justify-end gap-3 p-6 md:p-8">
          <h1 className="text-4xl font-bold">{s.name}</h1>
          <p className="text-cream"><span className="capitalize">{s.category}</span>, {s.address_line}</p>
          <p className="text-sm">{reviews.data.length > 0 ? `${average.toFixed(1)} ★ from ${reviews.count} ${reviews.count === 1 ? "review" : "reviews"}` : "New on Nukkora"}</p>
          <form action={toggleSaved}>
            <input type="hidden" name="shop" value={id.data} /><input type="hidden" name="saved" value={saved ? "yes" : "no"} />
            <button className="rounded-lg bg-cream px-5 py-2.5 font-bold text-brand">{saved ? "♥ Saved" : "♡ Save shop"}</button>
          </form>
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <aside className="rounded-xl bg-cream p-5 text-sm lg:sticky lg:top-20 lg:order-2">
          <dl className="space-y-3">
            {hours && <div><dt className="font-bold">{open ? "Open now" : "Closed now"}</dt><dd>{hours.opens.slice(0, 5)} to {hours.closes.slice(0, 5)}</dd></div>}
            <div>
              <dt className="font-bold">{!s.accepting_orders ? "Not taking online orders" : s.delivery_enabled ? "Delivery and pickup" : "Pickup only"}</dt>
              {s.accepting_orders && s.delivery_enabled && <dd>{rupees(s.delivery_fee)} fee, within {s.delivery_radius_km} km{s.min_delivery_order > 0 && `, minimum ${rupees(s.min_delivery_order)}`}</dd>}
            </div>
          </dl>
          <a className="mt-3 inline-block font-semibold underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}>Get directions</a>
          {inCart > 0 && <Link href="/cart" className="button mt-4 block text-center">View cart ({inCart})</Link>}
        </aside>

        <div className="min-w-0 space-y-10">
          {offers.length > 0 && (
            <section className="rounded-2xl border border-marigold p-4">
              <h2 className="section-title">On offer</h2>
              <ul className={grid}>{offers.map(product)}</ul>
            </section>
          )}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand/20 pb-3">
              <h2 className="section-title">All products ({rows.length})</h2>
              <form role="search" className="flex gap-2">
                <input key={q} className="field w-44 !py-2 text-sm" type="search" name="q" defaultValue={q} maxLength={60} aria-label="Search this shop" placeholder="Search this shop" />
                <button className="button-quiet">Search</button>
              </form>
            </div>
            {rows.length === 0 && <p className="mt-4">This shop has not listed any products yet.</p>}
            {rows.length > 0 && shown.length === 0 && <p className="mt-4">Nothing matches “{q}”. <Link className="underline" href={`/shop/${id.data}`}>Show all products</Link></p>}
            {groups.length > 1 && <nav aria-label="Aisles" className="sticky top-14 z-[5] flex gap-2 overflow-x-auto bg-paper py-3 text-sm font-semibold">
              {groups.map((g, n) => <a key={g} href={`#aisle-${n}`} className="shrink-0 rounded-full border border-brand/25 px-4 py-2">{g}</a>)}
            </nav>}
            {groups.map((g, n) => (
              <div key={g} id={`aisle-${n}`} className="scroll-mt-32">
                {groups.length > 1 && <h3 className="mt-6 text-lg font-bold text-brand">{g}</h3>}
                <ul className={grid}>{shown.filter((l) => (l.aisle ?? "Other") === g).map(product)}</ul>
              </div>
            ))}
          </section>
          {reviews.data.some((r) => r.comment) && (
            <section>
              <h2 className="section-title">What customers said</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">{reviews.data.filter((r) => r.comment).slice(0, 10).map((r, n) => <li key={n} className="row"><p className="font-bold">{r.rating} ★</p><p>{r.comment}</p></li>)}</ul>
            </section>
          )}
        </div>
      </div>
      <CartBar />
    </div>
  );
}
