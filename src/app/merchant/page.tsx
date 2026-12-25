import { requireUser } from "@/features/auth/guards";
export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("shop_members").select("shop_id, shops(name)").eq("user_id", userId);
  if (error) throw new Error("Could not load your shops");
  return (<div className="space-y-4"><h1 className="text-3xl font-extrabold">Your shops</h1>
    {data.length === 0 ? <p>No shop is linked to this account yet.</p>
      : <ul>{data.map((m) => <li key={m.shop_id}>{(m.shops as unknown as { name: string }).name}</li>)}</ul>}</div>);
}
