import Link from "next/link";
import { requireAdmin } from "@/features/auth/guards";
import { refund } from "@/features/extras/actions";
import { orderTime, statusText } from "@/features/ordering/status";
import { rupees } from "@/lib/money";
import { cancelOrder } from "@/features/admin/controls";
import { WaitingAlert } from "@/features/admin/waiting-alert";
import { env } from "@/lib/env";

const unfinished = ["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "refund_pending"];
const size = 25;

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; q?: string; page?: string }> }) {
  const params = await searchParams;
  const { supabase } = await requireAdmin();
  const all = params.view === "all";
  const status = params.status && params.status in statusText ? params.status : "";
  // Characters with a meaning in the filter syntax are dropped from the search.
  const q = String(params.q ?? "").replace(/[^\p{L}\p{M}\p{N} ]/gu, "").trim().slice(0, 40);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  let query = supabase.from("orders")
    .select("id, status, status_reason, total, customer_name, phone, created_at, shops(name, shop_private(owner_phone))", { count: "exact" });
  if (status) query = query.eq("status", status);
  else if (!all) query = query.in("status", unfinished);
  if (q) query = query.or(`customer_name.ilike.%${q}%,phone.ilike.%${q}%`);
  // Unfinished orders are shown oldest first, so the longest wait is on top.
  const { data, error, count } = await query.order("created_at", { ascending: !all }).range((page - 1) * size, page * size - 1);
  if (error) throw error;
  const pages = Math.max(1, Math.ceil((count ?? 0) / size));
  const href = (change: Record<string, string>) => ({ pathname: "/admin/orders", query: { ...(all && { view: "all" }), ...(status && { status }), ...(q && { q }), ...change } });

  return (
    <div className="space-y-5">
      <h1 className="page-title">Orders</h1>
      <WaitingAlert url={env.url} apiKey={env.key} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="View" className="flex text-sm font-semibold">
          {[["Unfinished", false], ["All orders", true]].map(([label, value]) => (
            <Link key={String(label)} href={value ? "/admin/orders?view=all" : "/admin/orders"} className={`border-b-2 px-4 py-2 ${all === value ? "border-brand text-brand" : "border-transparent text-ink/60"}`}>{label}</Link>
          ))}
        </nav>
        <form className="flex flex-wrap gap-2 text-sm">
          {all && <input type="hidden" name="view" value="all" />}
          <input key={q} className="field w-52 !py-2" type="search" name="q" defaultValue={q} aria-label="Customer name or phone" placeholder="Customer name or phone" />
          <select key={status} className="field !py-2" name="status" defaultValue={status} aria-label="Status">
            <option value="">Any status</option>
            {Object.entries(statusText).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="button-quiet">Apply</button>
        </form>
      </div>
      <p className="text-sm text-ink/60">{count ?? 0} {count === 1 ? "order" : "orders"}</p>
      {data.length === 0 ? <p className="rounded-xl bg-cream p-8 text-center">No orders match. <Link className="underline" href="/admin/orders">Clear filters</Link></p> : (
        <ul className="divide-y divide-brand/10 overflow-hidden rounded-xl border border-brand/15 bg-paper text-sm">
          {data.map((o) => {
            const shop = [o.shops].flat()[0];
            const phone = [shop?.shop_private].flat()[0]?.owner_phone;
            return (
              <li key={o.id} className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[1.4fr_1.2fr_1fr_6rem_13rem] xl:items-start">
                <p><strong className="block">{shop?.name}</strong><a className="underline" href={`tel:${phone}`}>{phone}</a></p>
                <p><strong className="block">{o.customer_name}</strong><a className="underline" href={`tel:+91${o.phone}`}>{o.phone}</a></p>
                <p><span className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${o.status === "pending" || o.status === "refund_pending" ? "bg-marigold/30" : "bg-cream"}`}>{statusText[o.status]}</span><span className="block text-xs text-ink/60">{orderTime(o.created_at)}{o.status_reason && `, ${o.status_reason}`}</span></p>
                <p className="font-bold tabular-nums xl:text-right">{rupees(o.total)}</p>
                <div>
                  {["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery"].includes(o.status) && <details><summary className="cursor-pointer font-semibold underline">Cancel order</summary>
                    <form action={cancelOrder} className="mt-2 flex flex-col gap-2"><input type="hidden" name="order" value={o.id} />
                      <input className="field !py-2" name="reason" required minLength={3} maxLength={300} aria-label="Reason" placeholder="Reason the customer will see" />
                      <button className="button !py-2">Cancel this order</button></form></details>}
                  {o.status === "refund_pending" && <details><summary className="cursor-pointer font-semibold underline">Mark refunded</summary>
                    <form action={refund} className="mt-2"><input type="hidden" name="order" value={o.id} /><button className="button-quiet" name="intent" value="paid">Yes, money was returned</button></form></details>}
                  {["delivered", "completed", "cancelled"].includes(o.status) && <details><summary className="cursor-pointer font-semibold underline">Record a refund</summary>
                    <form action={refund} className="mt-2 flex flex-col gap-2">
                      <input type="hidden" name="order" value={o.id} />
                      <input className="field !py-2" name="amount" type="number" min="0.01" max={o.total} step="0.01" required aria-label="Amount" placeholder="Amount (₹)" />
                      <input className="field !py-2" name="reason" required minLength={3} maxLength={300} aria-label="Reason" placeholder="Reason" />
                      <button className="button !py-2">Record refund</button>
                    </form></details>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-end gap-3 text-sm">
          {page > 1 && <Link className="button-quiet" href={href({ page: String(page - 1) })}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className="button-quiet" href={href({ page: String(page + 1) })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
