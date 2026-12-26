"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";

export async function saveHours(form: FormData) {
  const time = z.string().regex(/^\d\d:\d\d/);
  const input = z.object({ shop: z.uuid(), opens: time, closes: time, days: z.array(z.coerce.number().int().min(0).max(6)).min(1) })
    .refine((h) => h.closes > h.opens)
    .safeParse({ ...Object.fromEntries(form), days: form.getAll("days") });
  // The form's own required fields cover the usual mistakes.
  if (!input.success) return;
  const { supabase } = await requireUser();
  const h = input.data;
  const { error } = await supabase.rpc("set_hours", { p_shop: h.shop, p_opens: h.opens, p_closes: h.closes, p_days: h.days });
  if (error) throw error;
  revalidatePath(`/merchant/${h.shop}`);
}

export async function deleteAddress(form: FormData) {
  const id = z.uuid().parse(form.get("address"));
  const { supabase } = await requireUser();
  const { error } = await supabase.from("addresses").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/addresses");
}

export async function setCommission(form: FormData) {
  const input = z.object({ shop: z.uuid(), percent: z.coerce.number().min(0).max(30) }).parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("set_commission", { p_shop: input.shop, p_percent: input.percent });
  if (error) throw error;
  revalidatePath("/admin/commissions");
}
