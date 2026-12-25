import { ForgotForm } from "@/components/password-forms";
export default async function Page({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  return <ForgotForm expired={(await searchParams).expired === "1"} />;
}
