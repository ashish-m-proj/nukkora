"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";

export async function toggleSaved(form: FormData) {
  const shop = z.uuid().parse(form.get("shop"));
  const { supabase, userId } = await requireUser();
  const { error } = form.get("saved") === "yes"
    ? await supabase.from("favourites").delete().eq("shop_id", shop).eq("user_id", userId)
    : await supabase.from("favourites").upsert({ shop_id: shop, user_id: userId }, { ignoreDuplicates: true });
  if (error) throw error;
  revalidatePath(`/shop/${shop}`);
  revalidatePath("/saved");
}

export async function reorder(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const order = z.uuid().parse(form.get("order"));
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("reorder", { p_order: order });
  if (error) return { error: error.message === "nothing_available"
    ? "None of these items are available right now." : "Could not reorder. Please try again." };
  revalidatePath("/cart");
  redirect(data > 0 ? `/cart?skipped=${data}` : "/cart");
}

export async function addReview(form: FormData) {
  const input = z.object({ order: z.uuid(), rating: z.coerce.number().int().min(1).max(5), comment: z.string().max(500) })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("add_review", { p_order: input.order, p_rating: input.rating, p_comment: input.comment });
  if (error) throw error;
  revalidatePath(`/orders/${input.order}`);
}

export async function removeReview(form: FormData) {
  const id = z.uuid().parse(form.get("review"));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/admin/reviews");
}
