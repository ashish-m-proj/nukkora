"use server";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";

export async function savePush(endpoint: string) {
  const url = z.url().max(999).parse(endpoint);
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("save_push", { p_endpoint: url });
  return !error;
}
