"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/features/auth/guards";

export async function changeSuspension(form: FormData) {
  const input = z.object({ shop: z.uuid(), decision: z.enum(["suspend", "reinstate"]), reason: z.string().trim().min(3).max(200) })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("set_shop_suspension", {
    p_shop: input.shop, p_suspend: input.decision === "suspend", p_reason: input.reason,
  });
  // "wrong_status" means another admin got there first; reloading shows the result.
  if (error && error.message !== "wrong_status") throw error;
  revalidatePath("/admin", "layout");
}

export async function cleanProduct(form: FormData) {
  const input = z.object({ product: z.uuid(), name: z.string().trim().min(2).max(100), into: z.uuid().or(z.literal("")) })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const merge = form.get("intent") === "merge";
  if (merge && !input.into) return;
  const { error } = merge
    ? await supabase.rpc("merge_product", { p_from: input.product, p_into: input.into })
    : await supabase.rpc("approve_product", { p_product: input.product, p_name: input.name });
  if (error && error.message !== "already_done") throw error;
  revalidatePath("/admin", "layout");
}

export async function changeBlock(form: FormData) {
  const input = z.object({ user: z.uuid(), reason: z.string().trim().min(3).max(200).optional() })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("set_customer_block", { p_user: input.user, p_reason: input.reason ?? null });
  if (error) throw error;
  revalidatePath("/admin/customers");
}

export async function saveLocality(form: FormData) {
  const input = z.object({ name: z.string().trim().min(2).max(60), active: z.enum(["yes", "no"]) }).parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("set_locality", { p_name: input.name, p_active: input.active === "yes" });
  if (error) throw error;
  revalidatePath("/admin/setup");
}

export async function addCategory(form: FormData) {
  const name = z.string().trim().min(2).max(40).parse(form.get("name"));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("add_category", { p_name: name });
  if (error) throw error;
  revalidatePath("/admin/setup");
}
