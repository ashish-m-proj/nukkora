import { cleanProduct } from "@/features/admin/actions";
import { requireAdmin } from "@/features/auth/guards";
import { removeListing } from "@/features/admin/controls";
import { rupees } from "@/lib/money";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q ?? "").trim().toLowerCase();
  const { supabase } = await requireAdmin();
  const [waiting, approved] = await Promise.all([
    supabase.from("products").select("id, name, category_id, categories(name)").eq("status", "unreviewed").order("name").limit(50),
    supabase.from("products").select("id, name, category_id").eq("status", "approved").order("name").limit(1000),
  ]);
  if (waiting.error) throw waiting.error;
  if (approved.error) throw approved.error;

  const live = await supabase.from("shop_products").select("id, price, shops(name), products(name)").is("removed_at", null).order("updated_at", { ascending: false }).limit(1000);
  if (live.error) throw live.error;
  const listings = live.data.map((l) => ({ id: l.id, price: l.price, name: [l.products].flat()[0]?.name ?? "Product", shop: [l.shops].flat()[0]?.name ?? "Shop" }))
    .filter((l) => `${l.name} ${l.shop}`.toLowerCase().includes(q)).slice(0, 50);

  return (
    <div className="space-y-4">
      <h1 className="page-title">Products to review</h1>
      <p>Approve one correct name first, then merge its duplicates into it. Merging cannot be undone here.</p>
      {waiting.data.length === 0 && <p>Nothing to review.</p>}
      <div className="grid items-start gap-3 lg:grid-cols-2">{waiting.data.map((p) => (
        <form key={p.id} action={cleanProduct} className="space-y-2 row">
          <input type="hidden" name="product" value={p.id} />
          <label className="label">{[p.categories].flat()[0]?.name}
            <input className="field" name="name" defaultValue={p.name} minLength={2} maxLength={100} required />
          </label>
          <div className="flex flex-wrap gap-3">
            <button className="button" name="intent" value="approve">Approve</button>
            <select className="field min-w-0 flex-1" name="into" defaultValue="" aria-label="Merge into">
              <option value="">Duplicate of…</option>
              {approved.data.filter((a) => a.category_id === p.category_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <button className="button-quiet" name="intent" value="merge">Merge</button>
          </div>
        </form>
      ))}</div>
      <h2 className="section-title">Live listings</h2>
      <form className="flex gap-2"><input className="field" type="search" name="q" defaultValue={q} aria-label="Product or shop" placeholder="Product or shop" /><button className="button-quiet">Search</button></form>
      <ul className="divide-y divide-brand/10 text-sm">{listings.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2"><span><strong>{l.name}</strong>, {l.shop}, {rupees(l.price)}</span>
          <details><summary className="cursor-pointer font-semibold text-danger">Remove</summary><form action={removeListing}><input type="hidden" name="listing" value={l.id} /><button className="button-quiet mt-2">Remove permanently</button></form></details></li>
      ))}</ul>
    </div>
  );
}
