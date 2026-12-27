import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";
import { Live } from "@/features/ordering/live";
import { StatusForm } from "@/features/ordering/status-form";
import { env } from "@/lib/env";
import { addReview } from "@/features/social/actions";
import { ReorderButton } from "@/features/social/reorder-button";
import { ComplaintForm } from "@/features/support/forms";
import { rupees } from "@/lib/money";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  const { data: order, error } = await supabase.from("orders")
    .select("status, status_reason, fulfilment, payment_method, subtotal, delivery_fee, total, address, created_at, shops(name, address_line), order_items(id, product_name, unit, unit_quantity, quantity, line_total)")
    .eq("id", id.data).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!order) notFound();
  const tickets = await supabase.from("support_tickets").select("id, message, reply, status")
    .eq("order_id", id.data).eq("user_id", userId).order("created_at");
  if (tickets.error) throw tickets.error;
  const review = await supabase.from("reviews").select("rating").eq("order_id", id.data).maybeSingle();
  if (review.error) throw review.error;
  const history = await supabase.from("order_status_history").select("id, status, created_at").eq("order_id", id.data).order("created_at");
  if (history.error) throw history.error;
  const phone = (await supabase.rpc("order_shop_phone", { p_order: id.data })).data as string | null;
  const received = order.status === "delivered" || order.status === "completed";
  const shop = [order.shops].flat()[0];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-2xl bg-brand p-6 text-paper">
        <Link className="text-sm underline" href="/orders">All orders</Link>
        <h1 className="mt-2 text-3xl font-bold">{statusText[order.status]}</h1>
        <p className="text-cream">{shop?.name}, {orderTime(order.created_at)}</p>
      </header>
      {!["rejected", "cancelled", "refund_pending", "refunded"].includes(order.status) && (() => {
        const delivery = order.fulfilment !== "pickup";
        const steps = ["pending", "accepted", "preparing", delivery ? "out_for_delivery" : "ready_for_pickup", "completed"];
        const at = order.status === "delivered" ? 3 : steps.indexOf(order.status);
        const labels = ["Placed", "Accepted", "Preparing", delivery ? "On the way" : "Ready", "Completed"];
        return (
          <ol aria-label="Order progress" className="flex rounded-xl border border-brand/15 bg-paper px-2 py-5 text-center text-xs font-semibold">
            {labels.map((label, n) => (
              <li key={label} aria-current={n === at ? "step" : undefined} className="flex-1">
                <div className={`h-1.5 ${n <= at ? "bg-leaf" : "bg-brand/15"}`} />
                <span className={`mx-auto -mt-2.5 mb-1 grid h-6 w-6 place-items-center rounded-full font-bold ${n <= at ? "bg-brand text-white" : "bg-cream"}`}>{n < at ? "✓" : n + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        );
      })()}
      <Live url={env.url} apiKey={env.key} filter={`id=eq.${id.data}`} />
      {order.status_reason && <p>Reason: {order.status_reason}</p>}
      <div className="grid items-start gap-6 md:grid-cols-[3fr_2fr]">
      <section className="rounded-xl bg-cream p-5">
      <h2 className="section-title">Your items</h2>
      <ul className="divide-y divide-brand/15 text-sm">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-3">
            <span>{i.quantity} × {i.product_name} ({i.unit_quantity} {i.unit})</span><span>{rupees(i.line_total)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-brand/20 pt-3 text-sm"><span>Delivery</span><span>{rupees(order.delivery_fee)}</span></p>
      <p className="mt-1 flex justify-between text-xl font-bold"><span>Total, by {order.payment_method === "upi" ? "UPI" : "cash"}</span><span>{rupees(order.total)}</span></p>
      </section>
      <div className="space-y-4">
      <p className="row"><strong className="block">{order.fulfilment === "pickup" ? "Pick up from" : "Deliver to"}</strong>{order.fulfilment === "pickup" ? shop?.address_line : order.address}</p>
      {phone && <a className="button-quiet block text-center" href={`tel:+91${phone}`}>Call the shop</a>}
      {history.data.length > 0 && <div className="row text-sm"><strong className="block">Updates</strong>
        <ul>{history.data.map((h) => <li key={h.id} className="flex justify-between gap-3 py-1"><span>{statusText[h.status]}</span><span>{orderTime(h.created_at)}</span></li>)}</ul>
      </div>}
      {order.status === "pending" && <StatusForm order={id.data} stop={{ status: "cancelled", label: "Cancel order", reason: false }} />}
      {review.data && <p>You rated this order {review.data.rating} of 5.</p>}
      {received && !review.data && (
        <form action={addReview} className="flex flex-col gap-3">
          <input type="hidden" name="order" value={id.data} />
          <label className="label">Rate this shop<select className="field" name="rating" required defaultValue="">
            <option value="" disabled>Choose</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}
          </select></label>
          <label className="label">Comment (optional, shown publicly)<input className="field" name="comment" maxLength={500} /></label>
          <button className="button">Send review</button>
        </form>
      )}
      {(received || order.status === "cancelled" || order.status === "rejected") && <ReorderButton order={id.data} />}
      {tickets.data.map((t) => (
        <div key={t.id} className="border-t pt-3">
          <p className="whitespace-pre-wrap"><span className="font-semibold">You reported:</span> {t.message}</p>
          <p className="whitespace-pre-wrap">{t.status === "closed" ? `Nukkora replied: ${t.reply}` : "We are looking into it."}</p>
        </div>
      ))}
      {!tickets.data.some((t) => t.status === "open") && tickets.data.length < 3 && <ComplaintForm order={id.data} />}
      </div>
      </div>
    </div>
  );
}
