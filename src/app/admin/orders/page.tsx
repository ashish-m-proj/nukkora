import Link from "next/link";
import { requireAdmin } from "@/features/auth/guards";
import { refund } from "@/features/extras/actions";
import { orderTime, statusText } from "@/features/ordering/status";
import { rupees } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const all = (await searchParams).view === "all";
  const { supabase } = await requireAdmin();
  let query = supabase.from("orders")
    .select("id, status, status_reason, total, customer_name, phone, created_at, shops(name, shop_private(owner_phone))");
  // Unfinished orders are shown oldest first, so the longest wait is on top.
  if (!all) query = query.in("status", ["pending", "accepted", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "refund_pending"]);
  const { data, error } = await query.order("created_at", { ascending: !all }).limit(100);
  if (error) throw error;

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">{all ? "Latest orders" : "Unfinished orders"}</h1>
      <Link className="underline" href={all ? "/admin/orders" : "/admin/orders?view=all"}>{all ? "Show unfinished only" : "Show all orders"}</Link>
      {data.length === 0 && <p>No orders here.</p>}
      <ul>
        {data.map((o) => {
          const shop = [o.shops].flat()[0];
          const phone = [shop?.shop_private].flat()[0]?.owner_phone;
          return (
            <li key={o.id} className="space-y-1 border-b py-3">
              <p className="font-bold">{shop?.name} · {statusText[o.status]} · {rupees(o.total)}</p>
              <p>{orderTime(o.created_at)}{o.status_reason && ` · ${o.status_reason}`}</p>
              <p>Shop: <a className="underline" href={`tel:${phone}`}>{phone}</a> · {o.customer_name}: <a className="underline" href={`tel:+91${o.phone}`}>{o.phone}</a></p>
              {o.status === "refund_pending" && <form action={refund}>
                <input type="hidden" name="order" value={o.id} /><button className="underline" name="intent" value="paid">Money returned: mark refunded</button></form>}
              {["delivered", "completed", "cancelled"].includes(o.status) && <details><summary className="cursor-pointer underline">Record a refund</summary>
                <form action={refund} className="mt-2 flex flex-wrap gap-3">
                  <input type="hidden" name="order" value={o.id} />
                  <input className="field w-32" name="amount" type="number" min="0.01" max={o.total} step="0.01" required aria-label="Amount" placeholder="Amount" />
                  <input className="field min-w-0 flex-1" name="reason" required minLength={3} maxLength={300} aria-label="Reason" placeholder="Reason" />
                  <button className="button">Record</button>
                </form></details>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
