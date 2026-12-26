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
    <div className="mx-auto max-w-2xl space-y-6">
      <Live url={env.url} apiKey={env.key} filter={`shop_id=eq.${id.data}`} />
      <Link className="underline" href={`/merchant/${id.data}`}>Back to {shop.name}</Link>
      <h1 className="text-3xl font-extrabold">Orders</h1>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Sales, 30 days", rupees(earned)], ["Completed orders", sales.data.length], ["To do now", open.data.length]].map(([name, value]) => (
          <div key={name} className="card p-4"><dt className="text-sm text-ink/70">{name}</dt><dd className="font-serif text-2xl font-bold">{value}</dd></div>
        ))}
      </dl>
      <p>Keep this page open to see new orders as they arrive.</p>
      <SoundAlert url={env.url} apiKey={env.key} shop={id.data} />
      <EnableAlerts publicKey={process.env.VAPID_PUBLIC_KEY} />
      <h2 className="text-xl font-bold">To do ({open.data.length})</h2>
      {open.data.length === 0 && <p>No orders waiting.</p>}
      <ul>
        {open.data.map((o) => (
          <li key={o.id} className="space-y-2 border-b py-4">
            <p className="font-bold">{statusText[o.status]} · {rupees(o.total)} by {o.payment_method === "upi" ? "UPI" : "cash"}</p>
            <p>{orderTime(o.created_at)} · {o.customer_name} · <a className="underline" href={`tel:+91${o.phone}`}>{o.phone}</a></p>
            <p>{o.fulfilment === "pickup" ? "Pickup" : `Deliver to ${o.address}`}
              {o.latitude !== null && <> · <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${o.latitude},${o.longitude}`}>Map</a></>}</p>
            <ul>{o.order_items.map((i) => <li key={i.id}>{i.quantity} × {i.product_name} ({i.unit_quantity} {i.unit})</li>)}</ul>
            {o.note && <p>Note: {o.note}</p>}
            <StatusForm order={o.id} next={nextStep(o.status, o.fulfilment)}
              stop={o.status === "pending" ? { status: "rejected", label: "Reject order", reason: true }
                : o.status === "delivered" ? undefined : { status: "cancelled", label: "Cancel order", reason: true }} />
          </li>
        ))}
      </ul>
      <h2 className="text-xl font-bold">Recent history</h2>
      {past.data.length === 0 && <p>Finished orders will appear here.</p>}
      <ul>
        {past.data.map((o) => (
          <li key={o.id} className="flex justify-between gap-4 border-b py-3">
            <span>{orderTime(o.created_at)} · {o.customer_name} · {statusText[o.status]}{o.status_reason && ` (${o.status_reason})`}</span>
            <span>{rupees(o.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
