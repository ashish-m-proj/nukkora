import "server-only";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/login");
  return { supabase, userId: data.claims.sub, aal: data.claims.aal };
}
export async function requireAdmin() {
  const ctx = await requireUser();
  const { data } = await ctx.supabase.from("admin_roles").select("role").eq("user_id", ctx.userId).maybeSingle();
  if (!data) notFound();
  return { ...ctx, role: data.role as string };
}
