import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EnableAlerts } from "@/features/push/enable";
import { requireUser } from "@/features/auth/guards";
import { Live } from "@/features/ordering/live";
import { orderTime, statusText } from "@/features/ordering/status";
import { StatusForm } from "@/features/ordering/status-form";
import { SoundAlert } from "@/features/ordering/sound-alert";
import { env } from "@/lib/env";
import { rupees } from "@/lib/money";

const stages = [
  ["New", ["pending"]],
  ["Preparing", ["accepted", "preparing"]],
  ["Handover and payment", ["ready_for_pickup", "out_for_delivery", "delivered"]],
] as const;
const done = ["completed", "rejected", "cancelled", "refunded"];
const columns = "id, status, status_reason, fulfilment, payment_method, total, customer_name, phone, address, latitude, longitude, note, created_at, order_items(id, product_name, unit, unit_quantity, quantity)";

function nextStep(status: string, fulfilment: string) {
  if (status === "pending") return { status: "accepted", label: "Accept order" };
  if (status === "accepted") return { status: "preparing", label: "Start preparing" };
  if (status === "preparing") return fulfilment === "pickup"
    ? { status: "ready_for_pickup", label: "Ready for pickup" } : { status: "out_for_delivery", label: "Out for delivery" };
  if (status === "ready_for_pickup") return { status: "delivered", label: "Customer collected it" };
  if (status === "out_for_delivery") return { status: "delivered", label: "Delivered" };
  if (status === "delivered") return { status: "completed", label: "Payment received" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  const member = await supabase.from("shop_members").select("shops(name)")
    .eq("shop_id", id.data).eq("user_id", userId).maybeSingle();
  if (member.error) throw member.error;
  const shop = [member.data?.shops].flat()[0];
  if (!shop) notFound();
  const list = `(${done.join(",")})`;
  const [open, past] = await Promise.all([
    supabase.from("orders").select(columns).eq("shop_id", id.data).not("status", "in", list).order("created_at"),
    supabase.from("orders").select(columns).eq("shop_id", id.data).in("status", done).order("created_at", { ascending: false }).limit(30),
  ]);
  if (open.error) throw open.error;
  if (past.error) throw past.error;
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sales = await supabase.from("orders").select("total").eq("shop_id", id.data).eq("status", "completed")
    .gte("created_at", since.toISOString()).limit(1000);
  if (sales.error) throw sales.error;
  const earned = sales.data.reduce((sum, o) => sum + Math.round(o.total * 100), 0) / 100;

  return (
    <div className="space-y-8">
      <Live url={env.url} apiKey={env.key} filter={`shop_id=eq.${id.data}`} />
      <header className="space-y-2">
        <Link className="text-sm font-semibold underline" href={`/merchant/${id.data}`}>Back to {shop.name}</Link>
        <h1 className="page-title">Orders</h1>
        <p className="text-sm text-ink/70">{sales.data.length} completed in 30 days, {rupees(earned)} in sales. Keep this page open to see new orders.</p>
        <div className="flex flex-wrap items-start gap-4">
          <SoundAlert url={env.url} apiKey={env.key} shop={id.data} />
          <EnableAlerts publicKey={process.env.VAPID_PUBLIC_KEY} />
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        {stages.map(([title, statuses]) => {
          const list = open.data.filter((o) => (statuses as readonly string[]).includes(o.status));
          return (
            <section key={title} className="space-y-3">
              <h2 className="flex items-baseline justify-between border-b-2 border-brand pb-2 text-xl font-bold text-brand">{title}<span className="text-3xl tabular-nums">{list.length}</span></h2>
              {list.length === 0 && <p className="text-sm text-ink/60">No orders at this stage.</p>}
              <ul className="space-y-3">
                {list.map((o) => (
                  <li key={o.id} className={`space-y-3 rounded-xl border p-4 ${o.status === "pending" ? "border-marigold bg-cream" : "border-brand/15 bg-paper"}`}>
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-serif text-lg font-bold">{o.customer_name}</p>
                        <p className="text-sm font-semibold">{o.fulfilment === "pickup" ? "Pickup" : "Delivery"}, {statusText[o.status]}</p>
                        <p className="text-xs text-ink/60">{orderTime(o.created_at)}</p>
                      </div>
                      <p className="text-right"><strong className="block font-serif text-2xl text-brand">{rupees(o.total)}</strong><span className="text-xs">{o.payment_method === "upi" ? "UPI" : "Cash"}</span></p>
                    </div>
                    <ul className="divide-y divide-brand/10 border-y border-brand/15">
                      {o.order_items.map((i) => <li key={i.id} className="flex gap-3 py-2"><strong>{i.quantity} ×</strong><span>{i.product_name} ({i.unit_quantity} {i.unit})</span></li>)}
                    </ul>
                    {o.note && <p className="rounded-lg bg-paper p-2 text-sm"><strong>Note:</strong> {o.note}</p>}
                    {o.fulfilment !== "pickup" && <p className="text-sm">{o.address}{o.latitude !== null && <> <a className="font-semibold underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${o.latitude},${o.longitude}`}>Directions</a></>}</p>}
                    <a className="button-quiet block text-center" href={`tel:+91${o.phone}`}>Call {o.phone}</a>
                    <StatusForm order={o.id} next={nextStep(o.status, o.fulfilment)}
                      stop={o.status === "pending" ? { status: "rejected", label: "Reject order", reason: true }
                        : o.status === "delivered" ? undefined : { status: "cancelled", label: "Cancel order", reason: true }} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {open.data.some((o) => !stages.some(([, x]) => (x as readonly string[]).includes(o.status))) && (
        <section>
          <h2 className="section-title">Refunds pending</h2>
          <ul className="mt-3 space-y-3">{open.data.filter((o) => o.status === "refund_pending").map((o) => (
            <li key={o.id} className="row space-y-2"><p><strong>{o.customer_name}</strong>, {rupees(o.total)}, {o.phone}</p><StatusForm order={o.id} next={nextStep(o.status, o.fulfilment)} /></li>
          ))}</ul>
        </section>
      )}
      <section>
        <h2 className="section-title">Recent history</h2>
        {past.data.length === 0 && <p>Finished orders will appear here.</p>}
        <ul className="mt-2 divide-y divide-brand/15 text-sm">
          {past.data.map((o) => (
            <li key={o.id} className="flex justify-between gap-4 py-3">
              <span><strong className="block">{o.customer_name}</strong>{statusText[o.status]}{o.status_reason && ` (${o.status_reason})`}, {orderTime(o.created_at)}</span>
              <strong>{rupees(o.total)}</strong>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
