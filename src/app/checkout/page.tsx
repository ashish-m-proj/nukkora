import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/features/auth/guards";
import { loadCart } from "@/features/cart/load";
import { CheckoutForm } from "@/features/ordering/checkout-form";
import { rupees } from "@/lib/money";

export default async function Page() {
  const { shop, rows, subtotal } = await loadCart();
  if (!shop || rows.length === 0 || rows.some((r) => !r.available)) redirect("/cart");
  const { supabase, userId } = await requireUser();
  const addresses = await supabase.from("addresses").select("id, line1, latitude, longitude").eq("user_id", userId).order("created_at").limit(10);
  if (addresses.error) throw addresses.error;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <Link className="text-sm font-semibold underline" href="/cart">Back to cart</Link>
        <h1 className="page-title mt-2">Checkout</h1>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <aside className="rounded-2xl bg-cream p-5 text-sm lg:sticky lg:top-20 lg:order-2">
          <h2 className="text-xl font-bold text-brand">Your order from {shop.name}</h2>
          <ul className="mt-3 divide-y divide-brand/15">
            {rows.map((r) => (
              <li key={r.shop_product_id} className="flex justify-between gap-4 py-3">
                <span><strong className="block">{r.name}</strong>{r.quantity} × {r.listing!.unit_quantity} {r.listing!.unit}</span>
                <strong className="tabular-nums">{rupees(Math.round(r.listing!.price * 100) * r.quantity / 100)}</strong>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t-2 border-brand pt-3 text-base font-bold"><span>Items</span><span>{rupees(subtotal)}</span></p>
          <Link className="mt-3 inline-block font-semibold underline" href="/cart">Change items</Link>
        </aside>
        <CheckoutForm subtotal={subtotal} delivery={shop.delivery_enabled} fee={shop.delivery_fee}
          minimum={shop.min_delivery_order} radius={shop.delivery_radius_km} addresses={addresses.data} />
      </div>
    </div>
  );
}
