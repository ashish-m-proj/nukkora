"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { units } from "@/features/catalogue/units";

export type ListingState = { error?: string; saved?: boolean };

const price = z.coerce.number().min(0.01).max(100000).multipleOf(0.01);
const item = z.object({
  shop: z.uuid(),
  category: z.uuid(),
  name: z.string().trim().min(2).max(100),
  unit: z.enum(units),
  quantity: z.coerce.number().min(0.001).max(100000).multipleOf(0.001),
  price,
});

// Permissions are checked inside the database functions.
export async function addListing(_: ListingState, form: FormData): Promise<ListingState> {
  const input = item.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Check the name, size and price." };
  const { supabase } = await requireUser();
  const i = input.data;
  const product = await supabase.rpc("add_product", { p_shop: i.shop, p_category: i.category, p_name: i.name });
  if (product.error) return { error: "Could not add the product. Please try again." };
  const { error } = await supabase.rpc("save_listing", {
    p_shop: i.shop, p_product: product.data, p_unit: i.unit, p_unit_quantity: i.quantity, p_price: i.price,
  });
  if (error) return { error: "Could not add the product. Please try again." };
  revalidatePath(`/merchant/${i.shop}/products`);
  return { saved: true };
}

const change = z.object({
  shop: z.uuid(), listing: z.uuid(), product: z.uuid(), unit: z.enum(units),
  quantity: z.coerce.number(), price, available: z.literal("on").optional(),
});

export async function changeListing(_: ListingState, form: FormData): Promise<ListingState> {
  const input = change.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Enter a price above zero, with at most two decimals." };
  const { supabase } = await requireUser();
  const i = input.data;
  const { error } = form.get("intent") === "remove"
    ? await supabase.rpc("remove_listing", { p_listing: i.listing })
    : await supabase.rpc("save_listing", {
      p_shop: i.shop, p_product: i.product, p_unit: i.unit, p_unit_quantity: i.quantity,
      p_price: i.price, p_available: i.available === "on",
    });
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath(`/merchant/${i.shop}/products`);
  return { saved: true };
}
