import { requireAdmin } from "@/features/auth/guards";
import { Bars, inr, monthsBack, Panel, Stats } from "@/components/ui";
import { setCommission } from "@/features/ordering/extra-actions";
import Link from "next/link";
import { collectCommission } from "@/features/admin/controls";

const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const cutoff = (days: number) => days ? new Date(Date.now() - days * 864e5).toISOString() : "";

export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const asked = (await searchParams).days;
  const days = [30, 90].find((d) => String(d) === asked) ?? 0;
  const { supabase } = await requireAdmin();
  const [shops, rates, earned, owed] = await Promise.all([
    supabase.from("shops").select("id, name").in("status", ["approved", "suspended"]).order("name"),
    supabase.from("commission_rates").select("shop_id, percent"),
    supabase.from("commissions").select("order_id, shop_id, percent, amount, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.rpc("commission_owed"),
  ]);
  for (const r of [shops, rates, earned, owed]) if (r.error) throw r.error;
  const from = cutoff(days);
  const rows = earned.data!.filter((c) => c.created_at >= from);
  const sum = (list: typeof rows) => list.reduce((t, c) => t + Math.round(Number(c.amount) * 100), 0) / 100;
  const name = new Map(shops.data!.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand">Commissions</h1>
        <nav aria-label="Period" className="flex gap-1 text-sm font-semibold">{[[0, "All"], [90, "90 days"], [30, "30 days"]].map(([d, label]) => <Link key={label} href={d ? `?days=${d}` : "/admin/commissions"} className={`rounded-lg px-3 py-1.5 ${d === days ? "bg-brand text-paper" : "bg-paper"}`}>{label}</Link>)}</nav>
      </div>
      <Stats items={[["Commission recorded", inr(sum(rows)), "Collect from each shop below"], ["Transactions", rows.length, "Latest 1,000 at most"], ["Average per order", inr(rows.length ? sum(rows) / rows.length : 0)], ["Shops with commission", new Set(rows.map((r) => r.shop_id)).size, `of ${shops.data!.length}`]]} />
      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Panel title="Commission, last 6 months"><Bars format={inr} data={monthsBack(6).map((m) => [m, sum(earned.data!.filter((c) => c.created_at.startsWith(m)))])} /></Panel>
        <Panel title="Recent transactions">
          {rows.length === 0 && <p className="text-sm">No transactions in this period.</p>}
          <ul className="divide-y divide-brand/10 text-sm">{rows.slice(0, 6).map((c) => <li key={c.order_id} className="flex justify-between gap-3 py-2"><span><strong className="block">{name.get(c.shop_id)}</strong>{date(c.created_at)}, {c.percent}%</span><strong>{inr(Number(c.amount))}</strong></li>)}</ul>
        </Panel>
      </div>
      <Panel title="Shop rates">
        <ul className="divide-y divide-brand/10 text-sm">
          {shops.data!.map((s) => {
            const mine = rows.filter((c) => c.shop_id === s.id);
            const due = Number((owed.data as { shop_id: string; owed: number }[]).find((x) => x.shop_id === s.id)?.owed ?? 0);
            return (
              <li key={s.id} className="grid grid-cols-2 items-center gap-3 py-3 md:grid-cols-[2fr_1fr_1fr_14rem]">
                <strong>{s.name}</strong><span>{mine.length} orders</span><span className="font-bold">{inr(sum(mine))}</span>
                <form action={setCommission} className="flex items-center justify-end gap-2"><input type="hidden" name="shop" value={s.id} /><input className="field w-24 !py-1.5" name="percent" type="number" min="0" max="30" step="0.01" required aria-label={`Commission percent for ${s.name}`} defaultValue={rates.data!.find((r) => r.shop_id === s.id)?.percent ?? 0} />%<button className="button-quiet">Save</button></form>
                <form action={collectCommission} className="col-span-full flex items-center justify-end gap-3"><input type="hidden" name="shop" value={s.id} /><input type="hidden" name="owed" value={due} /><span>Owed: <strong>{inr(due)}</strong></span>{due > 0 && <button className="button-quiet">Mark collected</button>}</form>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
