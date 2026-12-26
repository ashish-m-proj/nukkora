import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";
import { rupees } from "@/lib/money";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  const { data: order, error } = await supabase.from("orders")
    .select("status, fulfilment, payment_method, subtotal, delivery_fee, total, address, created_at, shops(name, address_line), order_items(id, product_name, unit, unit_quantity, quantity, line_total)")
    .eq("id", id.data).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!order) notFound();
  const shop = [order.shops].flat()[0];

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link className="underline" href="/orders">All orders</Link>
      <h1 className="text-3xl font-extrabold">{statusText[order.status]}</h1>
      <p>{shop?.name} · {orderTime(order.created_at)}</p>
      <p>{order.fulfilment === "pickup" ? `Pick up from ${shop?.address_line}` : `Deliver to ${order.address}`}</p>
      <ul>
        {order.order_items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 border-b py-2">
            <span>{i.quantity} × {i.product_name} ({i.unit_quantity} {i.unit})</span><span>{rupees(i.line_total)}</span>
          </li>
        ))}
      </ul>
      <p>Items {rupees(order.subtotal)} · Delivery {rupees(order.delivery_fee)}</p>
      <p className="text-xl font-bold">Total {rupees(order.total)}, by {order.payment_method === "upi" ? "UPI" : "cash"}</p>
    </div>
  );
}
