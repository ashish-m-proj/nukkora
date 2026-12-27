import Link from "next/link";
import { loadCart } from "@/features/cart/load";
import { Quantity } from "@/features/cart/quantity";
import { rupees } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: Promise<{ skipped?: string }> }) {
  const skipped = Number((await searchParams).skipped) || 0;
  const { shop, rows, subtotal } = await loadCart();
  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl bg-cream p-8 text-center">
        <h1 className="text-3xl font-bold text-brand">Your cart is empty</h1>
        <p>Add something from a neighbourhood shop to start an order.</p>
        <Link className="button inline-block" href="/">Find a shop</Link>
        <p className="flex justify-center gap-4 text-sm font-semibold underline">
          <Link href="/orders">Order again</Link><Link href="/saved">Saved shops</Link>
        </p>
      </div>
    );
  }
  const ready = rows.every((r) => r.available);
  const count = rows.reduce((t, r) => t + (r.available ? r.quantity : 0), 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-20 lg:pb-0">
      <header>
        <h1 className="page-title">Your cart</h1>
        {shop && <p className="mt-2">From <Link className="font-bold underline" href={`/shop/${shop.id}`}>{shop.name}</Link>. Add more from the same shop any time.</p>}
      </header>
      {skipped > 0 && <p role="status" className="rounded-lg bg-cream p-3">{skipped} item(s) from your old order are not available and were left out.</p>}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ul className="divide-y divide-brand/15">
          {rows.map((r) => (
            <li key={r.shop_product_id} className="flex gap-4 py-4 first:pt-0">
              {r.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.photo} alt="" className="h-24 w-24 shrink-0 rounded-xl bg-paper object-cover" />
              ) : <span aria-hidden="true" className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-cream font-serif text-3xl text-brand">{r.name.charAt(0)}</span>}
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-bold">{r.name}</p>
                    {r.available
                      ? <p className="text-sm text-ink/60">{r.listing!.unit_quantity} {r.listing!.unit}, {rupees(r.listing!.price)} each</p>
                      : <p className="text-sm text-danger">No longer available</p>}
                  </div>
                  {r.available && <strong className="font-serif text-xl tabular-nums text-brand">{rupees(Math.round(r.listing!.price * 100) * r.quantity / 100)}</strong>}
                </div>
                <Quantity listing={r.shop_product_id} quantity={r.quantity} available={r.available} />
              </div>
            </li>
          ))}
        </ul>
        <aside className="space-y-3 rounded-2xl bg-cream p-5 lg:sticky lg:top-20">
          <h2 className="text-xl font-bold text-brand">Order summary</h2>
          <p className="flex justify-between gap-3 border-b border-brand/20 pb-3"><span>{count} {count === 1 ? "item" : "items"}</span><strong className="text-xl">{rupees(subtotal)}</strong></p>
          {shop && (shop.delivery_enabled ? (
            <p className="text-sm">Delivery costs {rupees(shop.delivery_fee)}. Pickup is free.
              {subtotal < shop.min_delivery_order && ` Add ${rupees(Math.round((shop.min_delivery_order - subtotal) * 100) / 100)} more to get delivery.`}</p>
          ) : <p className="text-sm">This shop offers pickup only.</p>)}
          <p className="text-sm text-ink/70">Pay the shop by cash or UPI when you get your order. You can cancel until the shop accepts it.</p>
          {ready ? <Link className="button hidden text-center lg:block" href="/checkout">Checkout</Link>
            : <p className="text-sm text-danger">Remove the unavailable items to check out.</p>}
        </aside>
      </div>
      {ready && (
        <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] border-t border-brand/15 bg-paper p-3 md:bottom-0 lg:hidden">
          <Link className="button flex justify-between gap-3" href="/checkout"><span>Checkout</span><span>{rupees(subtotal)}</span></Link>
        </div>
      )}
    </div>
  );
}
