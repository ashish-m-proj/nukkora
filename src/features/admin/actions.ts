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
