import { redirect } from "next/navigation";
import { MfaForm } from "@/components/mfa-form";
import { requireAdminAccount } from "@/features/auth/guards";

export default async function Page() {
  const { supabase, aal } = await requireAdminAccount();
  if (aal === "aal2") redirect("/admin");
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return <MfaForm factorId={data.totp[0]?.id} />;
}
