import { requireUser } from "@/features/auth/guards";

// For display only. The order total is always worked out again in the database.
export async function loadCart() {
  const { supabase, userId } = await requireUser();
  const [cart, items] = await Promise.all([
    supabase.from("carts").select("shops(id, name, accepting_orders, delivery_enabled, delivery_fee, min_delivery_order, delivery_radius_km)")
      .eq("user_id", userId).maybeSingle(),
    supabase.from("cart_items")
      .select("shop_product_id, quantity, shop_products(unit, unit_quantity, price:price_now, photo_path, is_available, in_stock, removed_at, products(name))")
      .eq("user_id", userId).order("shop_product_id"),
  ]);
  if (cart.error) throw cart.error;
  if (items.error) throw items.error;
  const shop = [cart.data?.shops].flat()[0];
  const rows = items.data.map((i) => {
    const listing = [i.shop_products].flat()[0];
    const available = !!shop?.accepting_orders && !!listing && listing.is_available && listing.in_stock && !listing.removed_at;
    const photo = listing?.photo_path ? supabase.storage.from("product-photos").getPublicUrl(listing.photo_path).data.publicUrl : null;
    return { ...i, listing, available, photo, name: [listing?.products].flat()[0]?.name ?? "Item" };
  });
  // Added up in paise to avoid rounding errors.
  const subtotal = rows.reduce((sum, r) => sum + (r.available ? Math.round(r.listing!.price * 100) * r.quantity : 0), 0) / 100;
  return { shop, rows, subtotal };
}
