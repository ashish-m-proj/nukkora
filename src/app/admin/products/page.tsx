import { cleanProduct } from "@/features/admin/actions";
import { requireAdmin } from "@/features/auth/guards";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [waiting, approved] = await Promise.all([
    supabase.from("products").select("id, name, category_id, categories(name)").eq("status", "unreviewed").order("name").limit(50),
    supabase.from("products").select("id, name, category_id").eq("status", "approved").order("name").limit(1000),
  ]);
  if (waiting.error) throw waiting.error;
  if (approved.error) throw approved.error;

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
    </div>
  );
}
