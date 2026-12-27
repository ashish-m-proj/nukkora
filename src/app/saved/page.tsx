import Link from "next/link";
import { requireUser } from "@/features/auth/guards";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("favourites").select("shop_id, shops(name, address_line, status)").eq("user_id", userId);
  if (error) throw error;
  const shops = data.map((f) => ({ id: f.shop_id, ...[f.shops].flat()[0]! })).filter((s) => s.status === "approved");
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="page-title">Saved shops</h1>
      {shops.length === 0 && <div className="rounded-xl bg-cream p-8 text-center"><p>Nothing saved yet.</p><Link className="button mt-3 inline-block" href="/">Find a shop</Link></div>}
      <ul className="grid gap-3 sm:grid-cols-2">{shops.map((s) => (
        <li key={s.id} className="card p-4 hover:bg-cream"><Link href={`/shop/${s.id}`}><span aria-hidden="true" className="mb-3 grid h-24 place-items-center rounded-lg bg-cream font-serif text-4xl text-brand">{s.name.charAt(0)}</span><span className="font-serif text-lg font-bold">{s.name}</span><br />{s.address_line}</Link></li>
      ))}</ul>
    </div>
  );
}
