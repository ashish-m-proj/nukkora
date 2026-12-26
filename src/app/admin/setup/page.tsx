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
    <div className="max-w-md space-y-4">
      <h1 className="text-3xl font-extrabold">Service areas</h1>
      {areas.data.map((a) => (
        <form key={a.id} action={saveLocality} className="flex justify-between gap-4 border-b py-2">
          <input type="hidden" name="name" value={a.name} />
          <span>{a.name} · {a.is_active ? "Live" : "Not launched"}</span>
          <button className="underline" name="active" value={a.is_active ? "no" : "yes"}>{a.is_active ? "Hide" : "Launch"}</button>
        </form>
      ))}
      <form action={saveLocality} className="flex gap-3">
        <input type="hidden" name="active" value="no" />
        <input className="field min-w-0 flex-1" name="name" required minLength={2} maxLength={60} aria-label="New neighbourhood" placeholder="New Patna neighbourhood" />
        <button className="button">Add</button>
      </form>
      <h2 className="text-xl font-bold">Product categories</h2>
      <p>{categories.data.map((c) => c.name).join(", ")}</p>
      <form action={addCategory} className="flex gap-3">
        <input className="field min-w-0 flex-1" name="name" required minLength={2} maxLength={40} aria-label="New category" placeholder="New category" />
        <button className="button">Add</button>
      </form>
    </div>
  );
}
