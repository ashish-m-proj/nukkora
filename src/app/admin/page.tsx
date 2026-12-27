import Link from "next/link";
import { rupees } from "@/lib/money";
import { requireAdmin } from "@/features/auth/guards";
import { reviewShop } from "@/features/shops/actions";
import { WaitingAlert } from "@/features/admin/waiting-alert";
import { env } from "@/lib/env";

const ist = (d: string | number | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const short = (key: string, o: Intl.DateTimeFormatOptions) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
const ranges = { day: ["Daily", 14, "today", "yesterday"], week: ["Weekly", 8, "this week", "last week"], month: ["Monthly", 6, "this month", "last month"] } as const;
type Range = keyof typeof ranges;

// Bucket key for a date: the day, the Monday of its week, or the first of its month.
function bucket(date: string, range: Range) {
  if (range === "month") return `${date.slice(0, 7)}-01`;
  const d = new Date(`${date}T00:00:00Z`);
  if (range === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function buckets(range: Range) {
  const d = new Date(`${bucket(ist(Date.now()), range)}T00:00:00Z`);
  return Array.from({ length: ranges[range][1] }, () => {
    const key = d.toISOString().slice(0, 10);
    if (range === "month") d.setUTCMonth(d.getUTCMonth() - 1);
    else d.setUTCDate(d.getUTCDate() - (range === "week" ? 7 : 1));
    return key;
  }).reverse();
}
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const change = (now: number, before: number) => before ? `${now >= before ? "Up" : "Down"} ${Math.abs(Math.round((now / before - 1) * 100))}%` : "";

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { supabase } = await requireAdmin();
  const asked = (await searchParams).range;
  const range: Range = asked === "week" || asked === "month" ? asked : "day";
  const keys = buckets(range);
  const since = `${keys[0]}T00:00:00+05:30`;
  const count = { count: "exact", head: true } as const;

  const [overview, orders, shops, pending, accounts, newAccounts, fees, complaints, logs] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.from("orders").select("shop_id, total, status, created_at", { count: "exact" }).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    supabase.from("shops").select("id, name, category, status").limit(1000),
    supabase.from("shops").select("id, name, category, address_line, photo_path, latitude, longitude, localities(name), shop_private(owner_phone)").eq("status", "pending").order("created_at").limit(50),
    supabase.from("profiles").select("id", count),
    supabase.from("profiles").select("id", count).gte("created_at", daysAgo(30)),
    supabase.from("commissions").select("amount", { count: "exact" }).limit(1000),
    supabase.from("support_tickets").select("id", count).eq("status", "open"),
    supabase.from("audit_logs").select("id, action, created_at").order("created_at", { ascending: false }).limit(6),
  ]);
  for (const r of [overview, orders, shops, pending, accounts, newAccounts, fees, complaints, logs]) if (r.error) throw r.error;
  const n = overview.data as Record<string, number>;
  const all = orders.data!;
  const done = all.filter((o) => o.status === "completed");
  const sum = (list: typeof done) => list.reduce((t, o) => t + Number(o.total), 0);

  const series = keys.map((k) => {
    const inBucket = all.filter((o) => bucket(ist(o.created_at), range) === k);
    return { k, orders: inBucket.length, value: sum(inBucket.filter((o) => o.status === "completed")) };
  });
  const [before, now] = series.slice(-2);
  const max = Math.max(1, ...series.map((x) => x.value));
  const shopList = shops.data!;
  const top = shopList.map((s) => {
    const mine = done.filter((o) => o.shop_id === s.id);
    return { ...s, orders: mine.length, value: sum(mine) };
  }).filter((s) => s.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
  const total = sum(done);
  const categories = ["grocery", "fruits", "vegetables", "stationery"].map((c) => ({
    c, value: sum(done.filter((o) => shopList.find((s) => s.id === o.shop_id)?.category === c)),
  })).sort((a, b) => b.value - a.value);
  const fee = fees.data!.reduce((t, f) => t + Math.round(Number(f.amount) * 100), 0) / 100;
  const queue: [string, number, string][] = [
    ["Shops to verify", pending.data!.length, "#review"],
    ["Orders waiting over 15 minutes", n.waiting_too_long, "/admin/orders"],
    ["Open complaints", complaints.count ?? 0, "/admin/complaints"],
  ];
  const figures = [
    ["Registered shops", String(shopList.length), `${n.approved_shops} verified, ${pending.data!.length} pending`],
    ["Registered accounts", String(accounts.count ?? 0), `${newAccounts.count ?? 0} joined in 30 days`],
    ["Orders today", String(n.orders_today), `${n.open_orders} still unfinished`],
    ["Commission recorded", rupees(fee), (fees.count ?? 0) > fees.data!.length ? `First ${fees.data!.length} records only` : "All time, not yet collected"],
  ];
  const h2 = "mb-3 border-b border-brand/20 pb-2 text-lg font-bold text-brand";

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-bold text-brand">Platform overview</h1>
          <p className="text-sm text-ink/70">{short(ist(daysAgo(0)), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <nav aria-label="Chart period" className="flex border-b border-brand/20 text-sm font-semibold">
          {(Object.keys(ranges) as Range[]).map((r) => (
            <Link key={r} href={`/admin?range=${r}`} aria-current={r === range ? "true" : undefined}
              className={`px-4 py-2 ${r === range ? "border-b-2 border-brand text-brand" : "text-ink/60"}`}>{ranges[r][0]}</Link>
          ))}
        </nav>
      </div>

      <WaitingAlert url={env.url} apiKey={env.key} />
      <section id="review" className="scroll-mt-20">
        <h2 className={h2}>Shops waiting for review</h2>
        {pending.data!.length === 0 && <p className="text-sm text-ink/70">Nothing to review.</p>}
        {pending.data!.map((s) => (
          <article key={s.id} className="flex flex-col gap-4 border-b border-brand/10 py-4 sm:flex-row">
            {s.photo_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl} alt={`Front of ${s.name}`} className="h-32 w-full rounded-lg object-cover sm:w-44" />
            ) : <p className="flex h-32 w-full items-center justify-center rounded-lg bg-cream text-sm sm:w-44">No photo yet</p>}
            <div className="min-w-0 flex-1 space-y-2 text-sm">
              <h3 className="font-serif text-xl font-bold">{s.name}</h3>
              <p><span className="capitalize">{s.category}</span>, {[s.localities].flat()[0]?.name}, {s.address_line}</p>
              <p>Phone: {[s.shop_private].flat()[0]?.owner_phone}. <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}>Check address</a></p>
              <form action={reviewShop} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="shop" value={s.id} /><input type="hidden" name="decision" value="approve" />
                <label className="flex items-center gap-2"><input type="checkbox" name="visited" required />I phoned the owner, visited, and checked the map pin</label>
                <button className="button !py-2" disabled={!s.photo_path}>Approve</button>
                {!s.photo_path && <span className="text-danger">Needs a shopfront photo first.</span>}
              </form>
              <form action={reviewShop} className="flex flex-wrap gap-2">
                <input type="hidden" name="shop" value={s.id} /><input type="hidden" name="decision" value="reject" />
                <input className="field min-w-0 flex-1 !py-2" name="reason" required minLength={3} maxLength={200} aria-label="Reason for rejection" placeholder="Reason for rejection" />
                <button className="rounded-lg border border-danger px-4 py-2 font-bold text-danger">Reject</button>
              </form>
            </div>
          </article>
        ))}
      </section>

      <div className="grid overflow-hidden rounded-2xl border border-brand/15 bg-paper lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section className="min-w-0 bg-brand p-6 text-paper">
          <h2 className="font-sans text-sm text-cream">Gross merchandise value {ranges[range][2]}</h2>
          <p className="font-serif text-5xl font-bold tabular-nums">{rupees(now.value)}</p>
          <p className="mt-1 text-sm text-cream">{before.value ? `${change(now.value, before.value)} against ${ranges[range][3]} (${rupees(before.value)}).` : `No completed sales ${ranges[range][3]} to compare with.`} {now.orders} orders, {before.orders} before.</p>
          <ol className="mt-6 flex h-56 items-end gap-1.5 border-b border-white/25 bg-[repeating-linear-gradient(to_top,transparent_0,transparent_calc(25%-1px),rgb(255_255_255/0.12)_25%)]">
            {series.map((x, i) => (
              <li key={x.k} title={`${short(x.k, { day: "numeric", month: "short" })}: ${rupees(x.value)}, ${x.orders} orders`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                <span aria-hidden="true" className="hidden text-[11px] text-cream lg:block">{x.value ? Math.round(x.value).toLocaleString("en-IN", { notation: "compact" }) : ""}</span>
                <span className="sr-only">{x.k}: {rupees(x.value)}</span>
                <span className={`w-full rounded-t-sm ${i === series.length - 1 ? "bg-marigold" : "bg-cream/45"}`} style={{ height: `${(x.value / max) * 88}%`, minHeight: 2 }} />
              </li>
            ))}
          </ol>
          <p className="mt-2 flex justify-between text-xs text-cream">
            <span>{short(keys[0], { day: "numeric", month: "short" })}</span><span>Peak {rupees(Math.max(...series.map((x) => x.value)))}</span><span>{short(keys[keys.length - 1], { day: "numeric", month: "short" })}</span>
          </p>
        </section>
        <section className="p-5">
          <h2 className="mb-2 text-lg font-bold text-brand">Needs your action</h2>
          <ul className="divide-y divide-brand/10">
            {queue.map(([label, value, href]) => (
              <li key={label}><Link href={href} className="flex items-center justify-between gap-3 py-4 text-sm font-semibold hover:underline">
                {label}<span className={`font-serif text-3xl tabular-nums ${value ? "text-danger" : "text-leaf"}`}>{value}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      </div>

      <dl className="grid grid-cols-2 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-brand/15">
        {figures.map(([k, v, note]) => (
          <div key={k} className="lg:px-5 lg:first:pl-0">
            <dt className="text-sm text-ink/70">{k}</dt>
            <dd className="font-serif text-3xl font-bold tabular-nums text-brand">{v}</dd>
            <dd className="text-xs text-ink/60">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section>
          <h2 className={h2}>Top shops in this period</h2>
          {top.length === 0 ? <p className="text-sm text-ink/70">No completed orders yet.</p> : (
            <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="text-ink/60"><tr><th className="py-2 font-normal">Shop</th><th className="font-normal">Category</th><th className="text-right font-normal">Orders</th><th className="text-right font-normal">Sales</th></tr></thead>
              <tbody className="divide-y divide-brand/10 tabular-nums">
                {top.map((s) => <tr key={s.id}><td className="py-3 pr-3 font-bold">{s.name}</td><td className="pr-3 capitalize">{s.category}</td><td className="text-right">{s.orders}</td><td className="pl-3 text-right font-bold">{rupees(s.value)}</td></tr>)}
              </tbody>
            </table></div>
          )}
        </section>
        <section>
          <h2 className={h2}>Sales by category</h2>
          {categories.map(({ c, value }) => (
            <div key={c} className="mb-4 text-sm">
              <p className="flex justify-between capitalize"><span>{c}</span><span className="tabular-nums">{rupees(value)}</span></p>
              <div className="mt-1 h-2 bg-brand/10"><div className="h-full bg-leaf" style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></div>
            </div>
          ))}
        </section>
      </div>

      <section>
        <h2 className={h2}>Recent admin activity</h2>
        {logs.data!.length === 0 && <p className="text-sm text-ink/70">No activity recorded yet.</p>}
        <ul className="grid gap-x-10 text-sm sm:grid-cols-2">
          {logs.data!.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 border-b border-brand/10 py-2">
              <span className="first-letter:uppercase">{l.action.replaceAll("_", " ")}</span>
              <time className="text-ink/60" dateTime={l.created_at}>{new Date(l.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</time>
            </li>
          ))}
        </ul>
      </section>
      {(orders.count ?? 0) > all.length && <p className="text-sm text-danger">Charts and rankings use only the latest {all.length} of {orders.count} orders in this period.</p>}

    </div>
  );
}
