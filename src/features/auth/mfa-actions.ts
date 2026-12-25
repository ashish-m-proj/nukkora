"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminAccount } from "@/features/auth/guards";

export type MfaState = { error?: string; factorId?: string; qr?: string; secret?: string };

export async function startEnrolment(): Promise<MfaState> {
  const { supabase } = await requireAdminAccount();
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) return { error: listError.message };
  if (factors.totp.length) return { error: "Two-factor login is already set up. Refresh the page." };
  // Clear half-finished attempts so a new QR code can be issued.
  for (const factor of factors.all.filter((f) => f.status === "unverified")) {
    await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
  if (error) return { error: error.message };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyCode(_: MfaState, form: FormData): Promise<MfaState> {
  const input = z.object({ factorId: z.uuid(), code: z.string().regex(/^\d{6}$/) })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "Enter the 6-digit code." };
  const { supabase } = await requireAdminAccount();
  const { error } = await supabase.auth.mfa.challengeAndVerify(input.data);
  if (error) return { error: "That code did not work. Try the newest one." };
  redirect("/admin");
}
