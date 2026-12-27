import { addCategory, saveLocality } from "@/features/admin/actions";
import { requireAdmin } from "@/features/auth/guards";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [areas, categories] = await Promise.all([
    supabase.from("localities").select("id, name, is_active").order("name"),
    supabase.from("categories").select("id, name").order("name"),
  ]);
  if (areas.error) throw areas.error;
  if (categories.error) throw categories.error;
  return (
    <div className="space-y-4">
      <h1 className="page-title">Service areas</h1>
      <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="space-y-3">
      <h2 className="section-title">Neighbourhoods ({areas.data.filter((a) => a.is_active).length} live)</h2>
      {areas.data.map((a) => (
        <form key={a.id} action={saveLocality} className="flex justify-between gap-4 row">
          <input type="hidden" name="name" value={a.name} />
          <span>{a.name} · {a.is_active ? "Live" : "Not launched"}</span>
          <button className="button-quiet" name="active" value={a.is_active ? "no" : "yes"}>{a.is_active ? "Hide" : "Launch"}</button>
        </form>
      ))}
      <form action={saveLocality} className="flex gap-3">
        <input type="hidden" name="active" value="no" />
        <input className="field min-w-0 flex-1" name="name" required minLength={2} maxLength={60} aria-label="New neighbourhood" placeholder="New Patna neighbourhood" />
        <button className="button">Add</button>
      </form>
      </section>
      <section className="space-y-3">
      <h2 className="section-title">Product categories</h2>
      <ul className="flex flex-wrap gap-2">{categories.data.map((c) => <li key={c.id} className="rounded-lg bg-cream px-3 py-1.5 text-sm font-semibold">{c.name}</li>)}</ul>
      <form action={addCategory} className="flex gap-3">
        <input className="field min-w-0 flex-1" name="name" required minLength={2} maxLength={40} aria-label="New category" placeholder="New category" />
        <button className="button">Add</button>
      </form>
      </section>
      </div>
    </div>
  );
}
