import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { active, byDay, lastWeek } from "@/components/dash";
import { inr, Stats } from "@/components/ui";
import { requireUser } from "@/features/auth/guards";
import { Live } from "@/features/ordering/live";
import { env } from "@/lib/env";
import { toggleOrders } from "@/features/admin/controls";
import { rupees } from "@/lib/money";

const thirtyDaysAgo = () => new Date(Date.now() - 30 * 864e5).toISOString();
const day = (d: string) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const lanes = [
  ["Incoming", ["pending"]],
  ["In progress", ["accepted", "preparing", "ready_for_pickup", "out_for_delivery", "delivered"]],
] as const;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  // Approved shops are readable by anyone, so check membership explicitly.
  const member = await supabase.from("shop_members").select("shop_id").eq("shop_id", id.data).eq("user_id", userId).maybeSingle();
  if (member.error) throw member.error;
  if (!member.data) notFound();
  const week = lastWeek();
  const since = thirtyDaysAgo();
  const [shop, recent, queue, listings, offers, sold, reviews] = await Promise.all([
    supabase.from("shops").select("name, category, address_line, photo_path, status, accepting_orders").eq("id", id.data).single(),
    supabase.from("orders").select("user_id, customer_name, total, status, created_at").eq("shop_id", id.data).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    supabase.from("orders").select("id, customer_name, total, status").eq("shop_id", id.data).in("status", active).order("created_at").limit(200),
    supabase.from("shop_products").select("id, price, in_stock, is_available, photo_path, products(name), listing_stock(quantity)").eq("shop_id", id.data).is("removed_at", null).order("in_stock").limit(1000),
    supabase.from("promotions").select("shop_product_id, sale_price, ends_at, shop_products!inner(shop_id)").eq("shop_products.shop_id", id.data),
    supabase.from("order_items").select("product_name, quantity, line_total, orders!inner(shop_id, status, created_at)").eq("orders.shop_id", id.data).eq("orders.status", "completed").gte("orders.created_at", since).limit(1000),
    supabase.from("reviews").select("rating").eq("shop_id", id.data).limit(1000),
  ]);
  for (const r of [shop, recent, queue, listings, offers, sold, reviews]) if (r.error) throw r.error;
  const s = shop.data!;
  const orders = recent.data!;
  const items = listings.data!;
  const base = `/merchant/${id.data}`;
  const done = orders.filter((o) => o.status === "completed");
  const doneToday = done.filter((o) => day(o.created_at) === week.today);
  const sum = (list: typeof done) => list.reduce((t, o) => t + Number(o.total), 0);
  const sales = byDay(week.days, orders);
  const max = Math.max(1, ...sales.map((x) => x.value));

  const best = new Map<string, { qty: number; value: number }>();
  for (const i of sold.data!) {
    const b = best.get(i.product_name) ?? { qty: 0, value: 0 };
    best.set(i.product_name, { qty: b.qty + i.quantity, value: b.value + Number(i.line_total) });
  }
  const bestSellers = [...best].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);

  const customers = new Map<string, { name: string; orders: number; last: string }>();
  for (const o of orders) {
    if (!o.user_id) continue;
    const c = customers.get(o.user_id) ?? { name: o.customer_name, orders: 0, last: o.created_at };
    c.orders += 1;
    customers.set(o.user_id, c);
  }
  const repeat = [...customers.values()].filter((c) => c.orders > 1).length;
  const rating = reviews.data!.length ? `${(reviews.data!.reduce((t, r) => t + r.rating, 0) / reviews.data!.length).toFixed(1)} of 5` : "No reviews yet";

  const sale = new Map(offers.data!.filter((o) => !o.ends_at || o.ends_at > new Date().toISOString()).map((o) => [o.shop_product_id, o.sale_price]));
  const out = items.filter((l) => !l.in_stock).length;
  const noPhoto = items.filter((l) => !l.photo_path).length;
  const todo = [
    out ? [`${out} out of stock. Restock or hide them.`, `${base}/products?show=low`] : null,
    noPhoto ? [`${noPhoto} without a photo. Add pictures.`, `${base}/products`] : null,
    !s.photo_path ? ["Add a photo of your shopfront.", `${base}/settings`] : null,
    s.status === "approved" && !s.accepting_orders ? ["You are not accepting orders.", `${base}/settings`] : null,
  ].filter((x) => x !== null);
  const h2 = "font-serif text-xl font-bold text-brand";
  const more = "text-sm font-semibold text-leaf underline";

  return (
    <div className="space-y-5">
      <Live url={env.url} apiKey={env.key} filter={`shop_id=eq.${id.data}`} />
      <header className="grid overflow-hidden rounded-2xl bg-brand text-paper sm:grid-cols-[14rem_1fr]">
        {s.photo_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl} alt={`Front of ${s.name}`} className="h-40 w-full object-cover sm:h-full" />
        ) : <div className="grid h-40 place-items-center bg-cream font-serif text-6xl text-brand sm:h-full">{s.name.charAt(0)}</div>}
        <div className="flex flex-wrap items-end justify-between gap-6 p-6">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold">{s.name}</h1>
            <p className="text-sm text-cream"><span className="capitalize">{s.category}</span>, {s.address_line}</p>
            <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <Link href={`${base}/settings`} className="rounded-full bg-paper px-4 py-1.5 font-bold capitalize text-brand">{s.status !== "approved" ? s.status : s.accepting_orders ? "Open for orders" : "Closed for orders"}</Link>
              {s.status === "approved" && <Link href={`/shop/${id.data}`} className="underline">View storefront</Link>}
            </p>
            {s.status === "approved" && <form action={toggleOrders} className="mt-3"><input type="hidden" name="shop" value={id.data} /><button className="rounded-lg bg-cream px-5 py-2.5 font-bold text-brand">{s.accepting_orders ? "Stop taking orders" : "Start taking orders"}</button></form>}
          </div>
        </div>
      </header>

      {queue.data!.some((o) => o.status === "pending") && (
        <Link href={`${base}/orders?stage=New`} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border-2 border-marigold bg-cream p-4 font-bold">
          <span>{queue.data!.filter((o) => o.status === "pending").length} new order(s) waiting for you</span><span className="button !py-2">Respond</span>
        </Link>
      )}
      <Stats items={[["Today’s sales", inr(sum(doneToday)), `${doneToday.length} completed`], ["This month", inr(sum(done.filter((o) => day(o.created_at).slice(0, 7) === week.today.slice(0, 7)))), "Completed orders"], ["Active orders", queue.data!.length], ["Completed, 30 days", done.length], ["Low stock", items.filter((l) => { const n = [l.listing_stock].flat()[0]?.quantity; return !l.in_stock || (n != null && n <= 5); }).length, "5 or fewer, or out"], ["Rating", rating]]} />
      <section aria-label="Order counter">
        <div className="mb-3 flex items-baseline justify-between"><h2 className={h2}>Order counter</h2><Link href={`${base}/orders`} className={more}>Manage orders</Link></div>
        <div className="grid gap-px overflow-hidden rounded-xl border border-brand/15 bg-brand/15 md:grid-cols-3">
          {lanes.map(([label, statuses]) => {
            const list = queue.data!.filter((o) => (statuses as readonly string[]).includes(o.status));
            return (
              <div key={label} className={`p-4 ${label === "Incoming" && list.length ? "bg-cream" : "bg-paper"}`}>
                <h3 className="flex items-baseline justify-between font-bold">{label}<span className="font-serif text-3xl tabular-nums">{list.length}</span></h3>
                {list.length === 0 && <p className="text-sm text-ink/60">Nothing here right now.</p>}
                <ul className="divide-y divide-brand/10 text-sm">
                  {list.slice(0, 4).map((o) => (
                    <li key={o.id}><Link href={`${base}/orders`} className="flex justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{o.customer_name}<span className="block text-xs capitalize text-ink/60">{o.status.replaceAll("_", " ")}</span></span><strong>{rupees(o.total)}</strong>
                    </Link></li>
                  ))}
                </ul>
              </div>
            );
          })}
          <div className="bg-paper p-4">
            <h3 className="flex items-baseline justify-between font-bold">Completed today<span className="font-serif text-3xl tabular-nums">{doneToday.length}</span></h3>
            <p className="text-sm text-ink/60">{done.length} completed in the last 30 days.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className={h2}>Your shelf</h2><Link href={`${base}/products`} className={more}>Products, stock and offers</Link></div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          <li><Link href={`${base}/products`} className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-brand/30 font-bold text-brand">Add product</Link></li>
          {items.slice(0, 9).map((l) => {
            const name = [l.products].flat()[0]?.name ?? "Product";
            const offer = sale.get(l.id);
            return (
              <li key={l.id} className="text-sm">
                <Link href={`${base}/products`}>
                  {l.photo_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={supabase.storage.from("product-photos").getPublicUrl(l.photo_path).data.publicUrl} alt="" className="aspect-square w-full rounded-xl bg-paper object-cover" />
                  ) : <div className="grid aspect-square place-items-center rounded-xl bg-cream font-serif text-4xl text-brand">{name.charAt(0)}</div>}
                  <p className="mt-2 truncate font-bold">{name}</p>
                </Link>
                <p>{offer ? <><strong>{rupees(offer)}</strong> <s className="text-ink/50">{rupees(l.price)}</s></> : <strong>{rupees(l.price)}</strong>}</p>
                <p className={l.in_stock && l.is_available ? "text-leaf" : "text-danger"}>{!l.is_available ? "Hidden" : !l.in_stock ? "Out of stock" : offer ? "On offer" : "In stock"}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className={h2}>Sales, last 7 days</h2>
          <ol className="mt-4 flex h-48 items-end gap-3 border-b border-brand/20">
            {sales.map((x) => (
              <li key={x.d} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs">
                <span className="tabular-nums">{x.value ? rupees(Math.round(x.value)) : ""}</span>
                <span className={`w-full rounded-t ${x.d === week.today ? "bg-marigold" : "bg-leaf/60"}`} style={{ height: `${(x.value / max) * 80}%`, minHeight: 2 }} />
                <span className="text-ink/60">{x.d.slice(8)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className={h2}>Best sellers, 30 days</h2>
          {bestSellers.length === 0 && <p className="mt-3 text-sm text-ink/70">Your top products appear after the first completed order.</p>}
          <ul className="mt-2 divide-y divide-brand/10 text-sm">
            {bestSellers.map(([name, b]) => <li key={name} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate font-semibold">{name}</span><span className="shrink-0 tabular-nums">{b.qty} sold, {rupees(b.value)}</span></li>)}
          </ul>
        </section>
        <section>
          <h2 className={h2}>Customers</h2>
          <p className="text-sm text-ink/70">{customers.size} in 30 days, {repeat} ordered more than once. Rating: {rating}.</p>
          <ul className="mt-2 divide-y divide-brand/10 text-sm">
            {[...customers].slice(0, 5).map(([key, c]) => <li key={key} className="flex justify-between gap-3 py-2"><span className="truncate font-semibold">{c.name}</span><span className="shrink-0 text-ink/70">{c.orders} {c.orders === 1 ? "order" : "orders"}, last {new Date(c.last).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</span></li>)}
          </ul>
        </section>
        <section>
          <div className="flex items-baseline justify-between"><h2 className={h2}>To do</h2><Link href="/notifications" className={more}>Notifications</Link></div>
          {todo.length === 0 && <p className="mt-2 text-sm text-ink/70">Your shop is in good shape.</p>}
          <ul className="mt-2 divide-y divide-brand/10 text-sm">
            {todo.map(([text, href]) => <li key={text}><Link href={href} className="block py-2 font-semibold hover:underline">{text}</Link></li>)}
          </ul>
        </section>
      </div>
      {orders.length === 1000 && <p className="text-sm text-danger">Figures use only the latest 1,000 orders.</p>}
    </div>
  );
}
