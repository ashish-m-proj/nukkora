import { changeSuspension } from "@/features/admin/actions";
import { requireAdmin } from "@/features/auth/guards";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shops")
    .select("id, name, status, address_line, localities(name), shop_private(owner_phone)")
    .in("status", ["approved", "suspended"]).order("name").limit(200);
  if (error) throw error;

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Shops</h1>
      {data.length === 0 && <p>No approved shops yet.</p>}
      {data.map((s) => (
        <section key={s.id} className="space-y-2 border-b pb-4">
          <h2 className="text-xl font-bold">{s.name}</h2>
          <p>{s.status === "suspended" ? "Suspended" : "Live"} · {[s.localities].flat()[0]?.name} · {s.address_line} · {[s.shop_private].flat()[0]?.owner_phone}</p>
          <form action={changeSuspension} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="shop" value={s.id} />
            <input className="field min-w-0 flex-1" name="reason" required minLength={3} maxLength={200} aria-label="Reason" placeholder="Reason" />
            <button className="button" name="decision" value={s.status === "suspended" ? "reinstate" : "suspend"}>
              {s.status === "suspended" ? "Reinstate" : "Suspend"}
            </button>
          </form>
        </section>
      ))}
    </div>
  );
}
