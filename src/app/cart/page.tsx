import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { Quantity } from "@/features/cart/quantity";

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const [cart, items] = await Promise.all([
    supabase.from("carts").select("shops(id, name, accepting_orders, delivery_enabled, delivery_fee, min_delivery_order)")
      .eq("user_id", userId).maybeSingle(),
    supabase.from("cart_items")
      .select("shop_product_id, quantity, shop_products(unit, unit_quantity, price, is_available, in_stock, removed_at, products(name))")
      .eq("user_id", userId).order("shop_product_id"),
  ]);
  if (cart.error) throw cart.error;
  if (items.error) throw items.error;
  const shop = [cart.data?.shops].flat()[0];
  if (items.data.length === 0) {
    return <div className="space-y-3"><h1 className="text-3xl font-extrabold">Your cart is empty</h1>
      <Link className="underline" href="/">Find a shop</Link></div>;
  }
  const rows = items.data.map((i) => {
    const listing = [i.shop_products].flat()[0];
    const available = !!shop?.accepting_orders && !!listing && listing.is_available && listing.in_stock && !listing.removed_at;
    return { ...i, listing, available, name: [listing?.products].flat()[0]?.name ?? "Item" };
  });
  // For display only. The order total is always worked out again in the database.
  const subtotal = rows.reduce((sum, r) => sum + (r.available ? Math.round(r.listing!.price * 100) * r.quantity : 0), 0);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-extrabold">Your cart</h1>
      {shop && <p>From <Link className="underline" href={`/shop/${shop.id}`}>{shop.name}</Link></p>}
      <ul>
        {rows.map((r) => (
          <li key={r.shop_product_id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
            <div>
              <p className="font-bold">{r.name}</p>
              {r.available
                ? <p>{r.listing!.unit_quantity} {r.listing!.unit} · {rupees(Math.round(r.listing!.price * 100))}</p>
                : <p className="text-danger">No longer available</p>}
            </div>
            <Quantity listing={r.shop_product_id} quantity={r.quantity} available={r.available} />
          </li>
        ))}
      </ul>
      <p className="text-xl font-bold">Items total: {rupees(subtotal)}</p>
      {shop && (shop.delivery_enabled
        ? <p>Delivery {rupees(Math.round(shop.delivery_fee * 100))}
            {shop.min_delivery_order > 0 && ` on orders of ${rupees(Math.round(shop.min_delivery_order * 100))} or more`}. Pickup is free.</p>
        : <p>This shop offers pickup only.</p>)}
      <p>Checkout is not open yet.</p>
    </div>
  );
}
