"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";

export type SettingsState = { error?: string; saved?: boolean };

const settings = z.object({
  shop: z.uuid(),
  accepting: z.literal("on").optional(),
  delivery: z.literal("on").optional(),
  fee: z.coerce.number().min(0).max(1000),
  minimum: z.coerce.number().min(0).max(10000),
  radius: z.coerce.number().min(0.5).max(10),
});

export async function saveOrdering(_: SettingsState, form: FormData): Promise<SettingsState> {
  const input = settings.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Check the fee, minimum order and distance." };
  const { supabase } = await requireUser();
  const s = input.data;
  const { error } = await supabase.rpc("set_ordering", {
    p_shop: s.shop, p_accepting: s.accepting === "on", p_delivery: s.delivery === "on",
    p_fee: s.fee, p_min: s.minimum, p_radius: s.radius,
  });
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/merchant", "layout");
  return { saved: true };
}
