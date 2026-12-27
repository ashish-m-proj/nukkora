import { requireAdmin } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";
import { ReplyForm } from "@/features/support/forms";
import { rupees } from "@/lib/money";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("support_tickets")
    .select("id, message, created_at, orders(status, total, customer_name, phone, shops(name, shop_private(owner_phone)))")
    .eq("status", "open").order("created_at").limit(50);
  if (error) throw error;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="page-title">Open complaints</h1>
      <p className="text-sm text-ink/70">{data.length} waiting, oldest first.</p>
      {data.length === 0 && <p className="rounded-xl bg-cream p-8 text-center">No open complaints. Everything is answered.</p>}
      {data.map((t) => {
        const order = [t.orders].flat()[0];
        const shop = [order?.shops].flat()[0];
        const phone = [shop?.shop_private].flat()[0]?.owner_phone;
        return (
          <section key={t.id} className="space-y-2 row">
            <h2 className="font-bold">{shop?.name} · {statusText[order?.status ?? ""]} · {rupees(order?.total ?? 0)}</h2>
            <p>{orderTime(t.created_at)} · {order?.customer_name}: <a className="underline" href={`tel:+91${order?.phone}`}>{order?.phone}</a> · Shop: <a className="underline" href={`tel:${phone}`}>{phone}</a></p>
            <p className="whitespace-pre-wrap rounded-lg bg-cream p-3">{t.message}</p>
            <ReplyForm ticket={t.id} />
          </section>
        );
      })}
    </div>
  );
}
