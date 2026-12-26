"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { alertOtherParty } from "@/features/push/send";
import { requireUser } from "@/features/auth/guards";

export type StatusState = { error?: string };

export async function changeStatus(_: StatusState, form: FormData): Promise<StatusState> {
  const input = z.object({
    order: z.uuid(),
    status: z.enum(["accepted", "rejected", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "completed", "cancelled"]),
    reason: z.string().trim().max(300).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Could not update the order." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_order_status", {
    p_order: input.data.order, p_status: input.data.status, p_reason: input.data.reason,
  });
  if (!error) await alertOtherParty(supabase, input.data.order);
  revalidatePath("/orders", "layout");
  revalidatePath("/merchant", "layout");
  if (error?.message === "reason_needed") return { error: "Write a short reason for the customer." };
  if (error?.message === "bad_transition") return { error: "This order has already changed." };
  if (error) return { error: "Could not update the order. Please try again." };
  return {};
}
