import { changeBlock } from "@/features/admin/actions";
import { requireAdmin } from "@/features/auth/guards";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [orders, blocked] = await Promise.all([
    supabase.from("orders").select("user_id, customer_name, phone, status").order("created_at", { ascending: false }).limit(500),
    supabase.from("blocked_users").select("user_id, reason"),
  ]);
  if (orders.error) throw orders.error;
  if (blocked.error) throw blocked.error;
  const customers = new Map<string, { name: string; phone: string; total: number; cancelled: number }>();
  for (const o of orders.data) {
    if (!o.user_id) continue;
    const c = customers.get(o.user_id) ?? { name: o.customer_name, phone: o.phone, total: 0, cancelled: 0 };
    c.total += 1;
    if (o.status === "cancelled" || o.status === "rejected") c.cancelled += 1;
    customers.set(o.user_id, c);
  }
  const reasons = new Map(blocked.data.map((b) => [b.user_id, b.reason]));

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Customers</h1>
      <p>From the latest 500 orders.</p>
      {customers.size === 0 && <p>No orders yet.</p>}
      {[...customers].map(([id, c]) => (
        <form key={id} action={changeBlock} className="space-y-2 border-b pb-3">
          <input type="hidden" name="user" value={id} />
          <p><span className="font-bold">{c.name}</span> · {c.phone} · {c.total} orders, {c.cancelled} cancelled or rejected</p>
          {reasons.has(id)
            ? <p>Blocked: {reasons.get(id)} <button className="underline">Unblock</button></p>
            : <div className="flex flex-wrap gap-3">
                <input className="field min-w-0 flex-1" name="reason" minLength={3} maxLength={200} required aria-label="Reason" placeholder="Reason" />
                <button className="underline">Block ordering</button>
              </div>}
        </form>
      ))}
    </div>
  );
}
