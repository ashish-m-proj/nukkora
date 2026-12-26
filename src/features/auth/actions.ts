"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email(), password: z.string().min(8).max(72) });
export type State = { error?: string; message?: string };

export async function authenticate(mode: "login" | "signup", _: State, form: FormData): Promise<State> {
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Enter a valid email and a password of at least 8 characters." };
  const supabase = await createClient();
  if (mode === "signup") {
    // The confirmation link must come back through the callback, which signs the person in.
    const origin = (await headers()).get("origin");
    const { data, error } = await supabase.auth.signUp({ ...input.data, options: { emailRedirectTo: `${origin}/auth/callback` } });
    if (error) return { error: error.message };
    if (!data.session) return { message: "Check your email to confirm your account." };
  } else {
    const { error } = await supabase.auth.signInWithPassword(input.data);
    if (error) return { error: "Email or password is incorrect." };
  }
  redirect("/account");
}
export async function signOut() {
  await (await createClient()).auth.signOut();
  redirect("/");
}
