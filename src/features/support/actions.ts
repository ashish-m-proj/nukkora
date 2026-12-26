"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";

export type TicketState = { error?: string };
const text = (minimum: number) => z.string().trim().min(minimum).max(1000);

export async function openTicket(_: TicketState, form: FormData): Promise<TicketState> {
  const input = z.object({ order: z.uuid(), message: text(10) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Tell us a little more: at least 10 characters." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("open_ticket", { p_order: input.data.order, p_message: input.data.message });
  if (error?.message === "too_many") return { error: "This order has had the most complaints allowed." };
  if (error && error.message !== "already_open") return { error: "Could not send. Please try again." };
  revalidatePath(`/orders/${input.data.order}`);
  return {};
}

export async function closeTicket(_: TicketState, form: FormData): Promise<TicketState> {
  const input = z.object({ ticket: z.uuid(), reply: text(3) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Write a reply for the customer." };
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("close_ticket", { p_ticket: input.data.ticket, p_reply: input.data.reply });
  if (error && error.message !== "not_open") return { error: "Could not close it. Please try again." };
  revalidatePath("/admin", "layout");
  return {};
}
