"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";

export type ProfileState = { error?: string; saved?: boolean };

const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema.optional());
const details = z.object({
  shop: z.uuid(),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  name: optional(z.string().trim().min(2).max(80)),
  category: optional(z.enum(["grocery", "fruits", "vegetables", "stationery"])),
  locality: optional(z.uuid()),
  address: optional(z.string().trim().min(5).max(200)),
  lat: optional(z.coerce.number()),
  lng: optional(z.coerce.number()),
});

export async function updateShop(_: ProfileState, form: FormData): Promise<ProfileState> {
  const input = details.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Check every field. The phone number needs 10 digits, without +91." };
  const { supabase } = await requireUser();
  const s = input.data;
  const { error } = await supabase.rpc("update_shop", {
    p_shop: s.shop, p_phone: s.phone, p_name: s.name, p_category: s.category,
    p_locality: s.locality, p_address: s.address, p_lat: s.lat, p_lng: s.lng,
  });
  if (error?.message.includes("already_pending")) return { error: "Another of your shops is already waiting for review." };
  if (error?.message.includes("outside_patna")) return { error: "That location is outside Patna." };
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/merchant", "layout");
  return { saved: true };
}

export async function uploadShopPhoto(_: ProfileState, form: FormData): Promise<ProfileState> {
  const shop = z.uuid().safeParse(form.get("shop"));
  const photo = form.get("photo");
  if (!shop.success || !(photo instanceof File) || photo.type !== "image/jpeg" || photo.size > 819200) {
    return { error: "Choose a photo and try again." };
  }
  const { supabase } = await requireUser();
  const before = await supabase.from("shops").select("photo_path").eq("id", shop.data).single();
  const path = `${shop.data}/${crypto.randomUUID()}.jpg`;
  const bucket = supabase.storage.from("shop-photos");
  const upload = await bucket.upload(path, photo, { contentType: "image/jpeg" });
  if (upload.error) return { error: "Could not upload the photo. Please try again." };
  const { error } = await supabase.rpc("set_shop_photo", { p_shop: shop.data, p_path: path });
  if (error) {
    await bucket.remove([path]);
    return { error: "Could not save the photo. Please try again." };
  }
  if (before.data?.photo_path) await bucket.remove([before.data.photo_path]);
  revalidatePath("/merchant", "layout");
  return { saved: true };
}
