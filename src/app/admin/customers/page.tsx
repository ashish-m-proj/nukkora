import { requireAdmin } from "@/features/auth/guards";
import { inr, Panel, Stats } from "@/components/ui";
import Link from "next/link";
import { changeBlock } from "@/features/admin/actions";
import { statusText } from "@/features/ordering/status";

const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const monthAgo = () => new Date(Date.now() - 30 * 864e5).toISOString();

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; show?: string; sort?: string; page?: string }> }) {
  const { q = "", show = "", sort = "", page = "1" } = await searchParams;
  const { supabase } = await requireAdmin();
  const head = { count: "exact", head: true } as const;
  const [orders, blocked, accounts, fresh] = await Promise.all([
    supabase.from("orders").select("id, user_id, customer_name, phone, status, total, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("blocked_users").select("user_id, reason"),
    supabase.from("profiles").select("id", head),
    supabase.from("profiles").select("id", head).gte("created_at", monthAgo()),
  ]);
  for (const r of [orders, blocked, accounts, fresh]) if (r.error) throw r.error;
  const map = new Map<string, NonNullable<typeof orders.data>>();
  for (const o of orders.data!) if (o.user_id) map.set(o.user_id, [...(map.get(o.user_id) ?? []), o]);
  const reasons = new Map(blocked.data!.map((b) => [b.user_id, b.reason]));
  const all = [...map].map(([id, list]) => ({ id, list, name: list[0].customer_name, phone: list[0].phone, spent: list.filter((o) => o.status === "completed").reduce((t, o) => t + Number(o.total), 0) }));
  const shown = all.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase()) && (show !== "repeat" || c.list.length > 1) && (show !== "blocked" || reasons.has(c.id)));

  if (sort === "spent") shown.sort((a, b) => b.spent - a.spent);
  if (sort === "orders") shown.sort((a, b) => b.list.length - a.list.length);
  const pages = Math.max(1, Math.ceil(shown.length / 20));
  const at = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  const to = (n: number) => ({ query: { q, show, sort, page: n } });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand">Customers</h1>
      <Stats items={[["Registered accounts", accounts.count ?? 0, "Includes shop owners"], ["New in 30 days", fresh.count ?? 0], ["Ordering customers", all.length, "From latest 1,000 orders"], ["Repeat customers", all.filter((c) => c.list.length > 1).length], ["Blocked", reasons.size]]} />
      <div className="grid items-start gap-4 xl:grid-cols-[3fr_1fr]">
        <Panel title="Customer directory">
          <form role="search" className="mb-2 flex flex-wrap gap-2"><input className="field w-full !py-2 text-sm sm:w-auto sm:flex-1" type="search" name="q" defaultValue={q} aria-label="Name or phone" placeholder="Name or phone" /><select className="field !py-2 text-sm" name="show" defaultValue={show} aria-label="Filter"><option value="">Everyone</option><option value="repeat">Repeat</option><option value="blocked">Blocked</option></select><select className="field !py-2 text-sm" name="sort" defaultValue={sort} aria-label="Sort"><option value="">Latest order</option><option value="spent">Highest spend</option><option value="orders">Most orders</option></select><button className="button-quiet">Apply</button></form>
          {shown.length === 0 && <p className="py-6 text-center text-sm">No customers match.</p>}
          <ul className="divide-y divide-brand/10 text-sm">
            {shown.slice((at - 1) * 20, at * 20).map((c) => (
              <li key={c.id} className="py-3">
                <div className="grid grid-cols-2 gap-2 md:grid-cols-[2fr_1fr_1fr_1fr]"><p><strong className="block">{c.name}</strong>{c.phone}</p><p>{c.list.length} {c.list.length === 1 ? "order" : "orders"}</p><p className="font-bold">{inr(c.spent)}</p><p>Last {date(c.list[0].created_at)}{reasons.has(c.id) && <strong className="block text-danger">Blocked</strong>}</p></div>
                <details className="mt-1"><summary className="cursor-pointer font-semibold text-leaf">History and actions</summary>
                  <p className="mt-2">First order here {date(c.list[c.list.length - 1].created_at)}. {c.list.filter((o) => o.status === "completed").length} completed, {c.list.filter((o) => o.status === "cancelled" || o.status === "rejected").length} cancelled or rejected.</p>
                  <ul className="my-2">{c.list.slice(0, 15).map((o) => <li key={o.id}>{date(o.created_at)}, {statusText[o.status]}, {inr(Number(o.total))}</li>)}</ul>
                  <form action={changeBlock} className="flex flex-wrap items-center gap-2"><input type="hidden" name="user" value={c.id} />{reasons.has(c.id) ? <><span>{reasons.get(c.id)}</span><button className="button-quiet">Unblock</button></> : <><input className="field min-w-0 flex-1 !py-2" name="reason" minLength={3} maxLength={200} required aria-label="Reason" placeholder="Reason for blocking" /><button className="button-quiet !text-danger">Block ordering</button></>}</form>
                </details>
              </li>
            ))}
          </ul>
          {pages > 1 && <nav aria-label="Pages" className="flex items-center justify-end gap-3 pt-3 text-sm">{at > 1 && <Link className="button-quiet" href={to(at - 1)}>Previous</Link>}<span>Page {at} of {pages}</span>{at < pages && <Link className="button-quiet" href={to(at + 1)}>Next</Link>}</nav>}
        </Panel>
        <Panel title="Highest completed spend">
          <ol className="divide-y divide-brand/10 text-sm">{[...all].sort((a, b) => b.spent - a.spent).slice(0, 8).map((c) => <li key={c.id} className="flex justify-between gap-3 py-2"><span className="truncate">{c.name}</span><strong>{inr(c.spent)}</strong></li>)}</ol>
        </Panel>
      </div>
    </div>
  );
}
