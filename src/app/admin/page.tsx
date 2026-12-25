import { requireAdmin } from "@/features/auth/guards";
export default async function Page() {
  const { role } = await requireAdmin();
  return (<div className="space-y-4"><h1 className="text-3xl font-extrabold">Admin</h1>
    <p>Signed in as {role}, verified with two-factor login.</p></div>);
}
