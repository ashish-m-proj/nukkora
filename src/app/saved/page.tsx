import Link from "next/link";
import { requireUser } from "@/features/auth/guards";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("favourites").select("shop_id, shops(name, address_line, status)").eq("user_id", userId);
  if (error) throw error;
  const shops = data.map((f) => ({ id: f.shop_id, ...[f.shops].flat()[0]! })).filter((s) => s.status === "approved");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Saved shops</h1>
      {shops.length === 0 && <p>Nothing saved yet. <Link className="underline" href="/">Find a shop</Link></p>}
      <ul>{shops.map((s) => (
        <li key={s.id} className="border-b py-3"><Link href={`/shop/${s.id}`}><span className="font-bold">{s.name}</span><br />{s.address_line}</Link></li>
      ))}</ul>
    </div>
  );
}
