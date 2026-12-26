"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/features/auth/guards";

export async function setSale(form: FormData) {
  const i = z.object({ shop: z.uuid(), listing: z.uuid(), price: z.coerce.number().min(0), days: z.coerce.number().int().min(0).max(30) })
    .parse(Object.fromEntries(form));
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_promotion", { p_listing: i.listing, p_price: i.price, p_days: i.days });
  // A sale price at or above the normal price is simply not applied.
  if (error && error.message !== "bad_sale") throw error;
  revalidatePath(`/merchant/${i.shop}/products`);
}

export async function requestChange(form: FormData) {
  const i = z.object({ shop: z.uuid(), name: z.string().trim().min(2).max(80), address: z.string().trim().min(5).max(200) })
    .parse(Object.fromEntries(form));
  const lat = String(form.get("lat") ?? "").trim();
  const lng = String(form.get("lng") ?? "").trim();
  const point = lat && lng ? z.object({ p_lat: z.coerce.number(), p_lng: z.coerce.number() }).parse({ p_lat: lat, p_lng: lng }) : {};
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("request_shop_change", { p_shop: i.shop, p_name: i.name, p_address: i.address, ...point });
  if (error) throw error;
  revalidatePath(`/merchant/${i.shop}`);
}

export async function reviewChange(form: FormData) {
  const id = z.uuid().parse(form.get("request"));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("review_shop_change", { p_request: id, p_approve: form.get("decision") === "approve" });
  if (error && error.message !== "already_done") throw error;
  revalidatePath("/admin/changes");
}

export async function refund(form: FormData) {
  const order = z.uuid().parse(form.get("order"));
  const { supabase } = await requireAdmin();
  const { error } = form.get("intent") === "paid"
    ? await supabase.rpc("finish_refund", { p_order: order })
    : await supabase.rpc("start_refund", {
      p_order: order,
      p_amount: z.coerce.number().positive().parse(form.get("amount")),
      p_reason: z.string().trim().min(3).max(300).parse(form.get("reason")),
    });
  if (error && error.message !== "bad_refund") throw error;
  revalidatePath("/admin/orders");
}
