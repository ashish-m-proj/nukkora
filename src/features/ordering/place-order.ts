"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { alertOtherParty } from "@/features/push/send";
import { requireUser } from "@/features/auth/guards";

export type OrderState = { error?: string };

const order = z.object({
  fulfilment: z.enum(["pickup", "delivery"]),
  payment: z.enum(["cash", "upi"]),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/),
  total: z.coerce.number().positive(),
  address: z.string().trim().max(300).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  note: z.string().trim().max(300).optional(),
});

const messages: Record<string, string> = {
  blocked: "Your account cannot place orders. Contact Nukkora.",
  closed_now: "This shop is closed right now. Order during its opening hours.",
  rate_limited: "You have placed many orders today. Try again tomorrow.",
  empty_cart: "Your cart is empty.",
  shop_closed: "This shop is not taking orders right now.",
  too_many_pending: "You already have 3 orders waiting for shops. Please wait for a reply.",
  no_delivery: "This shop offers pickup only.",
  bad_details: "Check your address and share your location.",
  too_far: "You are outside this shop's delivery distance. Choose pickup instead.",
  unavailable: "Something in your cart is no longer available. Check your cart.",
  not_enough: "The shop does not have enough of an item. Check your cart.",
  below_minimum: "Your items are below the minimum order for delivery.",
  price_changed: "A price or fee changed. Check the new total and order again.",
};

export async function placeOrder(_: OrderState, form: FormData): Promise<OrderState> {
  const input = order.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Enter your name and a 10-digit mobile number." };
  const { supabase } = await requireUser();
  const o = input.data;
  const { data, error } = await supabase.rpc("place_order", {
    p_fulfilment: o.fulfilment, p_payment: o.payment, p_name: o.name, p_phone: o.phone,
    p_expected_total: o.total, p_address: o.address, p_lat: o.lat, p_lng: o.lng, p_note: o.note,
  });
  if (error) {
    revalidatePath("/checkout");
    return { error: messages[error.message] ?? "Could not place the order. Please try again." };
  }
  // Saving the address is a convenience: a failure here must not hide a placed order.
  if (form.get("save") === "on" && o.fulfilment === "delivery" && o.address) {
    const { userId } = await requireUser();
    const existing = await supabase.from("addresses").select("id").eq("user_id", userId).eq("line1", o.address).limit(1);
    if (!existing.data?.length) {
      await supabase.from("addresses").insert({ user_id: userId, line1: o.address, location: `SRID=4326;POINT(${o.lng} ${o.lat})` });
    }
  }
  await alertOtherParty(supabase, data as string);
  revalidatePath("/cart");
  redirect(`/orders/${data}`);
}
