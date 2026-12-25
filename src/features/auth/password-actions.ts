"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/features/auth/guards";
import type { State } from "@/features/auth/actions";

export async function requestReset(_: State, form: FormData): Promise<State> {
  const email = z.email().safeParse(form.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });
  // Same reply either way, so nobody can find out which emails have accounts.
  if (error) console.error("Password reset:", error.code);
  return { message: "If that email has an account, a reset link is on its way. Open it in this same browser." };
}

export async function updatePassword(_: State, form: FormData): Promise<State> {
  const password = z.string().min(8).max(72).safeParse(form.get("password"));
  if (!password.success) return { error: "Use 8 to 72 characters." };
  if (form.get("confirm") !== password.data) return { error: "The passwords do not match." };
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error?.code === "insufficient_aal") return { error: "This account uses two-factor login. Open /admin, enter your code, then return to /reset-password." };
  if (error) return { error: error.message };
  await supabase.auth.signOut({ scope: "others" });
  redirect("/account");
}
