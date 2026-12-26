import Link from "next/link";
import { loadCart } from "@/features/cart/load";
import { Quantity } from "@/features/cart/quantity";
import { rupees } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: Promise<{ skipped?: string }> }) {
  const skipped = Number((await searchParams).skipped) || 0;
  const { shop, rows, subtotal } = await loadCart();
  if (rows.length === 0) {
    return <div className="space-y-3"><h1 className="text-3xl font-extrabold">Your cart is empty</h1>
      <Link className="underline" href="/">Find a shop</Link></div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-extrabold">Your cart</h1>
      {skipped > 0 && <p role="status">{skipped} item(s) from your old order are not available and were left out.</p>}
      {shop && <p>From <Link className="underline" href={`/shop/${shop.id}`}>{shop.name}</Link></p>}
      <ul>
        {rows.map((r) => (
          <li key={r.shop_product_id} className="flex flex-wrap items-center justify-between gap-3 border-b py-3">
            <div>
              <p className="font-bold">{r.name}</p>
              {r.available
                ? <p>{r.listing!.unit_quantity} {r.listing!.unit} · {rupees(r.listing!.price)}</p>
                : <p className="text-danger">No longer available</p>}
            </div>
            <Quantity listing={r.shop_product_id} quantity={r.quantity} available={r.available} />
          </li>
        ))}
      </ul>
      <p className="text-xl font-bold">Items total: {rupees(subtotal)}</p>
      {shop && (shop.delivery_enabled
        ? <p>Delivery {rupees(shop.delivery_fee)}
            {shop.min_delivery_order > 0 && ` on orders of ${rupees(shop.min_delivery_order)} or more`}. Pickup is free.</p>
        : <p>This shop offers pickup only.</p>)}
      {rows.every((r) => r.available)
        ? <Link className="button inline-block" href="/checkout">Checkout</Link>
        : <p className="text-danger">Remove the unavailable items to check out.</p>}
    </div>
  );
}
