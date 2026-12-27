import Link from "next/link";
import { rupees } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

// Floating summary of the signed-in customer's cart. The database works out the real total at checkout.
export async function CartBar() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from("cart_items")
    .select("quantity, shop_products(price:price_now, is_available, in_stock, removed_at)").eq("user_id", auth.user.id);
  const rows = (data ?? []).map((i) => ({ quantity: i.quantity, listing: [i.shop_products].flat()[0] }));
  const live = rows.filter((r) => r.listing && r.listing.is_available && r.listing.in_stock && !r.listing.removed_at);
  if (!live.length) return null;
  const count = live.reduce((t, r) => t + r.quantity, 0);
  const total = live.reduce((t, r) => t + Math.round(r.listing!.price * 100) * r.quantity, 0) / 100;
  return (
    <>
      <div aria-hidden="true" className="h-16" />
      <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 md:bottom-4 md:left-auto md:right-6 md:w-80">
        <Link href="/cart" className="button flex justify-between gap-3 shadow-lg"><span>{count} {count === 1 ? "item" : "items"}, {rupees(total)}</span><span>View cart</span></Link>
      </div>
    </>
  );
}
