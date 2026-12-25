import { requireAdmin } from "@/features/auth/guards";
export default async function Page() {
  const { role, aal } = await requireAdmin();
  return (<div className="space-y-4"><h1 className="text-3xl font-extrabold">Admin</h1>
    <p>Signed in as {role}.</p>
    {aal !== "aal2" && <p>Admin data stays locked until two-factor login is set up.</p>}</div>);
}
