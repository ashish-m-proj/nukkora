import Link from "next/link";
import { changeSuspension } from "@/features/admin/actions";
import { inr, Panel, Stats } from "@/components/ui";
import { requireAdmin } from "@/features/auth/guards";

const monthAgo = () => new Date(Date.now() - 30 * 864e5).toISOString();

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const params = await searchParams;
  const q = String(params.q ?? "").trim().toLowerCase();
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shops")
    .select("id, name, status, address_line, localities(name), shop_private(owner_phone)")
    .in("status", ["approved", "suspended"]).order("name").limit(200);
  if (error) throw error;

  const [orders, reviews, waiting] = await Promise.all([
    supabase.from("orders").select("shop_id, total, status").gte("created_at", monthAgo()).limit(1000),
    supabase.from("reviews").select("shop_id, rating").limit(1000),
    supabase.from("shops").select("id, name").eq("status", "pending").limit(20),
  ]);
  for (const r of [orders, reviews, waiting]) if (r.error) throw r.error;
  const shown = data.filter((s) => s.name.toLowerCase().includes(q) && (!params.status || s.status === params.status));
  const done = orders.data!.filter((o) => o.status === "completed");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand">Shops</h1>
      <Stats items={[["Live shops", data.filter((s) => s.status === "approved").length], ["Suspended", data.filter((s) => s.status === "suspended").length], ["Waiting for review", waiting.data!.length], ["Sales, 30 days", inr(done.reduce((t, o) => t + Number(o.total), 0)), `${done.length} completed orders`]]} />
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_1fr]">
        <Panel title="Shop directory">
          <form role="search" className="mb-2 flex flex-wrap gap-2"><input className="field w-full !py-2 text-sm sm:w-auto sm:flex-1" type="search" name="q" defaultValue={q} aria-label="Shop name" placeholder="Shop name" /><select className="field !py-2 text-sm" name="status" defaultValue={params.status} aria-label="Status"><option value="">Any status</option><option value="approved">Live</option><option value="suspended">Suspended</option></select><button className="button-quiet">Apply</button></form>
          {shown.length === 0 && <p className="py-6 text-center text-sm">No shops match.</p>}
          <ul className="divide-y divide-brand/10 text-sm">
            {shown.map((s) => {
              const off = s.status === "suspended";
              const mine = done.filter((o) => o.shop_id === s.id);
              const stars = reviews.data!.filter((r) => r.shop_id === s.id);
              return (
                <li key={s.id} className="py-3">
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_1fr]">
                    <p><strong className="block">{s.name}</strong>{[s.localities].flat()[0]?.name}</p>
                    <p><strong className="block">{inr(mine.reduce((t, o) => t + Number(o.total), 0))}</strong>{mine.length} orders</p>
                    <p>{stars.length ? `${(stars.reduce((t, r) => t + r.rating, 0) / stars.length).toFixed(1)} ★ (${stars.length})` : "No reviews"}</p>
                    <p className={off ? "font-bold text-danger" : "font-bold text-leaf"}>{off ? "Suspended" : "Live"}</p>
                  </div>
                  <details className="mt-1"><summary className="cursor-pointer font-semibold text-leaf">Details and actions</summary>
                    <p className="my-2">{s.address_line}. Phone {[s.shop_private].flat()[0]?.owner_phone}</p>
                    {!off && <p className="mb-2 text-danger">Suspending hides the shop and cancels its unfinished orders.</p>}
                    <form action={changeSuspension} className="flex flex-wrap gap-2"><input type="hidden" name="shop" value={s.id} /><input className="field min-w-0 flex-1 !py-2" name="reason" required minLength={3} maxLength={200} aria-label="Reason" placeholder="Reason" /><button className="button-quiet" name="decision" value={off ? "reinstate" : "suspend"}>{off ? "Reinstate" : "Suspend"}</button></form>
                  </details>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Verification queue">
          {waiting.data!.length === 0 && <p className="text-sm">Nothing waiting.</p>}
          <ul className="divide-y divide-brand/10 text-sm">{waiting.data!.map((w) => <li key={w.id} className="flex justify-between gap-3 py-2"><span>{w.name}</span><Link className="font-bold underline" href="/admin#review">Review</Link></li>)}</ul>
        </Panel>
      </div>
    </div>
  );
}
