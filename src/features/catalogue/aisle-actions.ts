"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";

export async function saveAisle(form: FormData) {
  const i = z.object({ shop: z.uuid(), listing: z.uuid(), aisle: z.string().max(30) }).parse(Object.fromEntries(form));
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_aisle", { p_listing: i.listing, p_aisle: i.aisle });
  if (error) throw error;
  revalidatePath(`/merchant/${i.shop}/products`);
}
