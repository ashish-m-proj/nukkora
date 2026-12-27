"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { units } from "@/features/catalogue/units";
import { starterAisle } from "@/features/catalogue/aisles";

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
  const { data, error } = await supabase.rpc("save_listing", {
    p_shop: i.shop, p_product: product.data, p_unit: i.unit, p_unit_quantity: i.quantity, p_price: i.price,
  });
  if (error) return { error: "Could not add the product. Please try again." };
  let problem: string | undefined;
  const photo = form.get("photo");
  if (photo instanceof File && photo.size) {
    const upload = new FormData();
    upload.set("shop", i.shop);
    upload.set("listing", data as string);
    upload.set("photo", photo);
    if ((await uploadListingPhoto({}, upload)).error) problem = "Product added, but the photo failed. Add it under Sale, photo and stock.";
  }
  revalidatePath(`/merchant/${i.shop}/products`);
  return { saved: true, error: problem };
}

export async function addStarter(_: ListingState, form: FormData): Promise<ListingState> {
  const ids = z.object({ shop: z.uuid(), category: z.uuid() }).safeParse(Object.fromEntries(form));
  if (!ids.success) return { error: "Could not add the items." };
  const items = form.getAll("item").map(String), prices = form.getAll("price").map(String);
  const { supabase } = await requireUser();
  let added = 0, failed = 0;
  for (const [n, value] of items.entries()) {
    if (!prices[n]) continue;
    const [name, unit, quantity] = value.split("|");
    const input = item.safeParse({ ...ids.data, name, unit, quantity, price: prices[n] });
    if (!input.success) { failed += 1; continue; }
    const i = input.data;
    const product = await supabase.rpc("add_product", { p_shop: i.shop, p_category: i.category, p_name: i.name });
    const saved = product.error ? product : await supabase.rpc("save_listing", {
      p_shop: i.shop, p_product: product.data, p_unit: i.unit, p_unit_quantity: i.quantity, p_price: i.price,
    });
    if (saved.error) failed += 1;
    else {
      added += 1;
      // Grouping is a convenience, so a failure here does not undo the item.
      if (starterAisle[i.name]) await supabase.rpc("set_aisle", { p_listing: saved.data as string, p_aisle: starterAisle[i.name] });
    }
  }
  revalidatePath(`/merchant/${ids.data.shop}/products`);
  if (failed) return { error: `${added} added, ${failed} could not be added.` };
  return added ? { saved: true } : { error: "Enter a price for at least one item." };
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

const stock = z.object({
  shop: z.uuid(), listing: z.uuid(),
  amount: z.coerce.number().min(0).max(100000).multipleOf(0.001),
});

export async function changeStock(_: ListingState, form: FormData): Promise<ListingState> {
  const input = stock.safeParse(Object.fromEntries(form));
  const intent = z.enum(["add", "take", "stop"]).safeParse(form.get("intent"));
  if (!input.success || !intent.success) return { error: "Enter a number, with at most three decimals." };
  const { supabase } = await requireUser();
  const { shop, listing, amount } = input.data;
  const { error } = await supabase.rpc("adjust_stock", {
    p_listing: listing,
    p_change: intent.data === "stop" ? null : intent.data === "add" ? amount : -amount,
    p_reason: intent.data === "add" ? "restock" : "count",
  });
  if (error?.message.includes("bad_stock")) return { error: "You cannot take away more than you have." };
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath(`/merchant/${shop}/products`);
  return { saved: true };
}

export async function uploadListingPhoto(_: ListingState, form: FormData): Promise<ListingState> {
  const input = z.object({ shop: z.uuid(), listing: z.uuid() }).safeParse(Object.fromEntries(form));
  const photo = form.get("photo");
  if (!input.success || !(photo instanceof File) || photo.type !== "image/jpeg" || photo.size > 819200) {
    return { error: "Choose a photo and try again." };
  }
  const { supabase } = await requireUser();
  const { shop, listing } = input.data;
  const before = await supabase.from("shop_products").select("photo_path").eq("id", listing).single();
  const path = `${shop}/${crypto.randomUUID()}.jpg`;
  const bucket = supabase.storage.from("product-photos");
  const upload = await bucket.upload(path, photo, { contentType: "image/jpeg" });
  if (upload.error) return { error: "Could not upload the photo. Please try again." };
  const { error } = await supabase.rpc("set_listing_photo", { p_listing: listing, p_path: path });
  if (error) {
    await bucket.remove([path]);
    return { error: "Could not save the photo. Please try again." };
  }
  if (before.data?.photo_path) await bucket.remove([before.data.photo_path]);
  revalidatePath(`/merchant/${shop}/products`);
  return { saved: true };
}
