"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";

export type ShopState = { error?: string };

const shop = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(["grocery", "fruits", "vegetables", "stationery"]),
  locality: z.uuid(),
  address: z.string().trim().min(5).max(200),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  lat: z.coerce.number(),
  lng: z.coerce.number(),
});

export async function submitShop(_: ShopState, form: FormData): Promise<ShopState> {
  const input = shop.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Check every field. The phone number needs 10 digits, without +91." };
  const { supabase } = await requireUser();
  const s = input.data;
  const { error } = await supabase.rpc("submit_shop", {
    p_name: s.name, p_category: s.category, p_locality: s.locality, p_address: s.address,
    p_phone: s.phone, p_lat: s.lat, p_lng: s.lng,
  });
  if (error?.message.includes("already_pending")) return { error: "You already have a shop waiting for review." };
  if (error?.message.includes("outside_patna")) return { error: "That location is outside Patna." };
  if (error) return { error: "Could not submit the shop. Please try again." };
  redirect("/merchant");
}

export async function reviewShop(form: FormData) {
  const input = z.object({ shop: z.uuid(), decision: z.enum(["approve", "reject"]), reason: z.string().max(200).default(""), visited: z.literal("on").optional() })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("review_shop", {
    p_shop: input.shop, p_approve: input.decision === "approve", p_reason: input.reason, p_visited: input.visited === "on",
  });
  // "not_pending" means it was already reviewed; refreshing the list is enough.
  if (error && !error.message.includes("not_pending") && !error.message.includes("reason_required")
    && !error.message.includes("visit_needed") && !error.message.includes("photo_needed")) throw error;
  revalidatePath("/admin");
}
