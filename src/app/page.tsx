import { active } from "@/components/dash";
import { rupees } from "@/lib/money";
import { openNow } from "@/lib/hours";
import { CartBar } from "@/features/cart/cart-bar";
import Link from "next/link";
import { z } from "zod";
import { LocationPicker } from "@/features/discovery/location-picker";
import { Results, type Match } from "@/features/discovery/results";
import { statusText } from "@/features/ordering/status";
import { createClient } from "@/lib/supabase/server";

const rightNow = () => new Date().toISOString();
const greeting = () => {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};
const step: Record<string, number> = { pending: 0, accepted: 1, preparing: 2, ready_for_pickup: 3, out_for_delivery: 3, delivered: 4 };

const search = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  area: z.uuid().optional(),
  type: z.enum(["grocery", "fruits", "vegetables", "stationery"]).optional().catch(undefined),
  q: z.string().trim().max(60).catch("").default(""),
});

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = search.safeParse(await searchParams);
  const { lat, lng, area, type, q = "" } = parsed.success ? parsed.data : {};
  const near = lat !== undefined && lng !== undefined;
  const searching = q.length >= 2;
  const place = near ? { p_lat: lat, p_lng: lng } : { p_locality: area };
  const supabase = await createClient();
  const [shops, localities, matches] = await Promise.all([
    supabase.rpc("nearby_shops", place),
    supabase.from("localities").select("id, name").eq("is_active", true).order("name"),
    searching ? supabase.rpc("search_listings", { p_query: q, ...place }) : null,
  ]);
  if (shops.error) throw shops.error;
  if (localities.error) throw localities.error;
  if (matches?.error) throw matches.error;
  const found = (matches?.data ?? []) as Match[];
  const all = shops.data as {
    id: string; name: string; category: string; address_line: string;
    photo_path: string | null; locality: string; distance_m: number | null;
  }[];
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  const ids = all.map((s) => s.id);
  const [profile, mine, saved, basket, picks, offers, reviews, hours] = await Promise.all([
    user ? supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle() : null,
    user ? supabase.from("orders").select("id, status, total, shops(name)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10) : null,
    user ? supabase.from("favourites").select("shop_id, shops(name, status)").eq("user_id", user.id).limit(20) : null,
    user ? supabase.from("cart_items").select("quantity").eq("user_id", user.id) : null,
    supabase.from("shop_products").select("id, shop_id, price, photo_path, products(name)").in("shop_id", ids).eq("is_available", true).eq("in_stock", true).is("removed_at", null).order("updated_at", { ascending: false }).limit(10),
    supabase.from("promotions").select("shop_product_id, sale_price, shop_products!inner(shop_id, price, photo_path, is_available, in_stock, removed_at, products(name))").in("shop_products.shop_id", ids).gt("ends_at", rightNow()).limit(50),
    supabase.from("reviews").select("shop_id, rating").limit(1000),
    supabase.from("shop_hours").select("shop_id, opens, closes, days").in("shop_id", ids),
  ]);
  const live = mine?.data?.find((o) => active.includes(o.status));
  const again = mine?.data?.filter((o) => o.status === "completed").slice(0, 3) ?? [];
  const shopName = (o: { shops: unknown }) => [o.shops as { name: string } | { name: string }[]].flat()[0]?.name ?? "Shop";
  const average = (id: string) => {
    const r = reviews.data?.filter((x) => x.shop_id === id) ?? [];
    return r.length ? r.reduce((t, x) => t + x.rating, 0) / r.length : 0;
  };
  const list = searching ? all.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))
    : type ? all.filter((s) => s.category === type) : all;
  const featured = searching ? undefined : [...list].sort((a, b) => Number(!!b.photo_path) - Number(!!a.photo_path) || average(b.id) - average(a.id))[0];
  const browse = (category?: string) => ({
    pathname: "/",
    query: { ...(near ? { lat, lng } : area ? { area } : {}), ...(category ? { type: category } : {}) },
  });
  const url = (bucket: string, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  const shopPhoto = (s: (typeof all)[number]) => s.photo_path ? url("shop-photos", s.photo_path)
    : s.category === "stationery" ? null : `/art/${s.category === "grocery" ? "grocery" : "vegetables"}.jpg`;
  const closed = (id: string) => { const h = hours.data?.find((x) => x.shop_id === id); return !!h && !openNow(h); };
  const about = (s: (typeof all)[number]) => [s.locality, s.distance_m !== null ? `${(s.distance_m / 1000).toFixed(1)} km` : "",
    average(s.id) ? `${average(s.id).toFixed(1)} ★` : "New", closed(s.id) ? "Closed now" : ""].filter(Boolean).join(", ");
  const real = (offers.data ?? []).map((o) => ({ ...o, l: [o.shop_products].flat()[0]! }))
    .filter((o) => o.l.is_available && o.l.in_stock && !o.l.removed_at && o.sale_price < o.l.price);
  const sale = new Map(real.map((o) => [o.shop_product_id, o.sale_price]));
  const tile = (id: string, shop: string, photo: string | null, products: { name: string } | { name: string }[] | null, price: number, was?: number) => {
    const name = [products].flat()[0]?.name ?? "Product";
    return (
      <li key={id} className="w-40 shrink-0 text-sm">
        <Link href={`/shop/${shop}`}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url("product-photos", photo)} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-paper object-cover" />
          ) : <span className="grid aspect-square place-items-center rounded-xl bg-cream font-serif text-4xl text-brand">{name.charAt(0)}</span>}
          <span className="mt-2 block truncate font-bold">{name}</span>
          <span className="block truncate text-ink/60">{all.find((s) => s.id === shop)?.name}</span>
          <strong>{rupees(price)}</strong> {was && <s className="text-ink/50">{rupees(was)}</s>}
        </Link>
      </li>
    );
  };
  const first = profile?.data?.full_name?.trim().split(/\s+/)[0];
  const cartCount = basket?.data?.reduce((t, i) => t + i.quantity, 0) ?? 0;
  const savedShops = (saved?.data ?? []).map((f) => ({ id: f.shop_id, ...[f.shops].flat()[0]! })).filter((s) => s.status === "approved");
  const h2 = "text-2xl font-bold text-brand";

  return (
    <div className="space-y-5 md:space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand md:text-3xl">{greeting()}{first ? `, ${first}` : ""}</h1>
          <p className="hidden text-ink/70 md:block">See what your neighbourhood shops have today.</p>
        </div>
        <nav aria-label="Your shortcuts" className="hidden gap-5 md:flex text-sm font-semibold text-brand">
          {user ? <><Link href="/cart" className="underline">Cart ({cartCount})</Link><Link href="/saved" className="underline">Saved ({savedShops.length})</Link><Link href="/account" className="underline">Profile</Link></>
            : <Link href="/login" className="underline">Sign in to track orders</Link>}
        </nav>
      </header>
      <form action="/" role="search" className="flex gap-3 md:hidden">
        {near ? <><input type="hidden" name="lat" value={lat} /><input type="hidden" name="lng" value={lng} /></>
          : area && <input type="hidden" name="area" value={area} />}
        <input key={q} className="field min-w-0 flex-1" type="search" name="q" defaultValue={q} minLength={2} maxLength={60}
          aria-label="Search products and shops" placeholder="Search atta, pens, tomatoes…" />
        <button className="button">Search</button>
      </form>
      <LocationPicker localities={localities.data} selected={near ? "near" : area ?? ""} query={q} />

      {live && (
        <Link href={`/orders/${live.id}`} className="block rounded-xl border border-brand/15 bg-cream p-4">
          <p className="flex justify-between gap-3 text-sm"><strong>Your order from {shopName(live)}</strong><span>{statusText[live.status]}</span></p>
          <span aria-hidden="true" className="mt-3 flex gap-1">
            {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step[live.status] ? "bg-brand" : "bg-brand/15"}`} />)}
          </span>
        </Link>
      )}

      <nav aria-label="Categories" className="grid grid-cols-5 gap-2 text-center text-xs font-bold md:text-sm">
        {([["", "All shops", "🏪"], ["grocery", "Grocery", "🛒"], ["vegetables", "Vegetables", "🥦"], ["fruits", "Fruits", "🍎"], ["stationery", "Stationery", "✏️"]] as const).map(([c, label, icon]) => (
          <Link key={label} href={browse(c || undefined)} aria-current={(type ?? "") === c ? "page" : undefined} className="flex min-w-0 flex-col items-center gap-1">
            <span aria-hidden="true" className={`grid aspect-square w-full max-w-24 place-items-center rounded-2xl text-3xl md:text-4xl ${(type ?? "") === c ? "bg-cream ring-2 ring-brand" : "bg-cream"}`}>{icon}</span>
            <span className="w-full truncate">{label}</span>
          </Link>
        ))}
      </nav>

      {q.length === 1 && <p role="status">Type at least 2 letters to search.</p>}

      {searching ? (
        <section className="space-y-3">
          <h2 className={h2}>Products matching “{q}”{near && " within 5 km"}</h2>
          {found.length === 0 ? <p>No products found for “{q}”. Try a shorter word or another neighbourhood, or <Link className="underline" href={browse()}>browse all shops</Link>.</p> : <Results matches={found} />}
        </section>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-2xl bg-cream">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/hero.jpg" alt="" className="h-40 w-full object-cover md:absolute md:inset-y-0 md:right-0 md:h-full md:w-3/5" />
            <div className="relative p-6 md:w-1/2 md:bg-gradient-to-r md:from-cream md:from-80% md:to-transparent md:py-12 md:pl-10">
              <p className="font-serif text-3xl font-bold text-brand md:text-4xl">Shop local. Grow together.</p>
              <p className="mt-2">Fresh staples and daily needs from your neighbourhood stores.</p>
              {featured && <Link href={`/shop/${featured.id}`} className="button mt-4 inline-block">Visit {featured.name}</Link>}
            </div>
          </div>
          {real.length > 0 && (
            <section>
              <h2 className={h2}>Offers near you</h2>
              <ul className="mt-3 flex gap-4 overflow-x-auto pb-2">{real.slice(0, 10).map((o) => tile(o.shop_product_id, o.l.shop_id, o.l.photo_path, o.l.products, o.sale_price, o.l.price))}</ul>
            </section>
          )}
        </>
      )}

      {(!searching || list.length > 0) && (
        <section id="shops">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={h2}>{searching ? "Matching shops" : near ? "Shops within 5 km" : "Neighbourhood shops"}</h2>
            {type && <Link href={browse()} className="text-sm font-semibold underline">Show all</Link>}
          </div>
          {list.length === 0 && <p className="mt-2">{near ? "No shops near you yet. Try choosing a neighbourhood." : "No shops here yet."}</p>}
          <ul className="mt-3 grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((s) => {
              const photo = shopPhoto(s);
              return (
                <li key={s.id}>
                  <Link href={`/shop/${s.id}`} className="block">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" />
                    ) : <span className="grid aspect-[4/3] place-items-center rounded-xl bg-cream font-serif text-5xl text-brand">{s.name.charAt(0)}</span>}
                    <h3 className="mt-2 font-serif text-lg font-bold">{s.name}</h3>
                    <p className="text-sm text-ink/70"><span className="capitalize">{s.category}</span>, {about(s)}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!searching && (picks.data?.length ?? 0) > 0 && (
        <section>
          <h2 className={h2}>Fresh on the shelves</h2>
          <ul className="mt-3 flex gap-4 overflow-x-auto pb-2">{picks.data!.map((p) => tile(p.id, p.shop_id, p.photo_path, p.products, sale.get(p.id) ?? p.price, sale.has(p.id) ? p.price : undefined))}</ul>
        </section>
      )}

      {!searching && (again.length > 0 || savedShops.length > 0) && (
        <div className="grid gap-8 md:grid-cols-2">
          {([["Order again", "/orders", again.map((o) => [o.id, `/orders/${o.id}`, shopName(o), rupees(o.total)])],
            ["Your saved shops", "/saved", savedShops.slice(0, 3).map((s) => [s.id, `/shop/${s.id}`, s.name, "Visit"])]] as const).map(([title, all, rows]) => rows.length > 0 && (
            <section key={title}>
              <div className="flex items-baseline justify-between"><h2 className={h2}>{title}</h2><Link href={all} className="text-sm underline">See all</Link></div>
              <ul className="mt-2 divide-y divide-brand/10">
                {rows.map(([key, href, name, side]) => <li key={key}><Link href={href} className="flex justify-between gap-3 py-3 text-sm"><span className="truncate font-semibold">{name}</span><strong>{side}</strong></Link></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-brand/20 pt-6">
        <div><h2 className={h2}>Own a shop?</h2><p className="text-ink/70">List it on Nukkora and take orders from your neighbourhood.</p></div>
        <Link className="button" href="/merchant">List your shop</Link>
      </section>
      <CartBar />
    </div>
  );
}
