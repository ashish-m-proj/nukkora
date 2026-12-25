import { NewPasswordForm } from "@/components/password-forms";
import { requireUser } from "@/features/auth/guards";
export default async function Page() {
  await requireUser();
  return <NewPasswordForm />;
}
