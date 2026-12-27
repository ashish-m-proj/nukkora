"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";
import { alertOtherParty } from "@/features/push/send";

export async function cancelOrder(form: FormData) {
  const i = z.object({ order: z.uuid(), reason: z.string().trim().min(3).max(300) }).parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("admin_cancel_order", { p_order: i.order, p_reason: i.reason });
  if (error && error.message !== "bad_transition") throw error;
  if (!error) await alertOtherParty(supabase, i.order);
  revalidatePath("/admin/orders");
}

export async function collectCommission(form: FormData) {
  const i = z.object({ shop: z.uuid(), owed: z.coerce.number() }).parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("mark_commission_collected", { p_shop: i.shop, p_expected: i.owed });
  // "changed" means a new order arrived; the reloaded page shows the new amount.
  if (error && error.message !== "changed") throw error;
  revalidatePath("/admin/commissions");
}

export async function removeListing(form: FormData) {
  const listing = z.uuid().parse(form.get("listing"));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("admin_remove_listing", { p_listing: listing });
  if (error) throw error;
  revalidatePath("/admin/products");
}

export async function toggleOrders(form: FormData) {
  const shop = z.uuid().parse(form.get("shop"));
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("shops")
    .select("accepting_orders, delivery_enabled, delivery_fee, min_delivery_order, delivery_radius_km").eq("id", shop).single();
  if (error) throw error;
  const result = await supabase.rpc("set_ordering", {
    p_shop: shop, p_accepting: !data.accepting_orders, p_delivery: data.delivery_enabled,
    p_fee: data.delivery_fee, p_min: data.min_delivery_order, p_radius: data.delivery_radius_km,
  });
  if (result.error) throw result.error;
  revalidatePath(`/merchant/${shop}`);
}
