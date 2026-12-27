"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";

export type CartState = { error?: string; saved?: boolean; otherShop?: boolean };

function explain(message: string): CartState {
  if (message.includes("other_shop")) return { otherShop: true, error: "Your cart has items from another shop." };
  if (message.includes("not_enough")) return { error: "The shop does not have that many." };
  if (message.includes("unavailable")) return { error: "This item is not available right now." };
  if (message.includes("bad_quantity")) return { error: "You can order up to 99 of one item." };
  return { error: "Could not update the cart. Please try again." };
}

export async function addToCart(_: CartState, form: FormData): Promise<CartState> {
  const listing = z.uuid().safeParse(form.get("listing"));
  if (!listing.success) return { error: "Could not update the cart. Please try again." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("add_to_cart", { p_listing: listing.data, p_replace: form.get("replace") === "yes" });
  if (error) return explain(error.message);
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function setQuantity(_: CartState, form: FormData): Promise<CartState> {
  const input = z.object({ listing: z.uuid(), quantity: z.coerce.number().int().min(0).max(100) })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Could not update the cart. Please try again." };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_cart_quantity", { p_listing: input.data.listing, p_quantity: input.data.quantity });
  if (error) return explain(error.message);
  revalidatePath("/", "layout");
  return { saved: true };
}
