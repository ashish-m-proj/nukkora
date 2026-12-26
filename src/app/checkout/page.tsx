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
    <div className="mx-auto max-w-md space-y-6">
      <Link className="underline" href="/cart">Back to cart</Link>
      <h1 className="text-3xl font-extrabold">Checkout</h1>
      <p>From {shop.name}</p>
      <ul>
        {rows.map((r) => (
          <li key={r.shop_product_id} className="flex justify-between gap-4 border-b py-2">
            <span>{r.quantity} × {r.name} ({r.listing!.unit_quantity} {r.listing!.unit})</span>
            <span>{rupees(Math.round(r.listing!.price * 100) * r.quantity / 100)}</span>
          </li>
        ))}
      </ul>
      <CheckoutForm subtotal={subtotal} delivery={shop.delivery_enabled} fee={shop.delivery_fee}
        minimum={shop.min_delivery_order} radius={shop.delivery_radius_km} addresses={addresses.data} />
    </div>
  );
}
