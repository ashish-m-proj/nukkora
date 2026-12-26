import { requireAdmin } from "@/features/auth/guards";
import { setCommission } from "@/features/ordering/extra-actions";
import { rupees } from "@/lib/money";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const [shops, rates, earned] = await Promise.all([
    supabase.from("shops").select("id, name").in("status", ["approved", "suspended"]).order("name"),
    supabase.from("commission_rates").select("shop_id, percent"),
    supabase.from("commissions").select("shop_id, amount").limit(1000),
  ]);
  if (shops.error) throw shops.error;
  if (rates.error) throw rates.error;
  if (earned.error) throw earned.error;
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Commissions</h1>
      <p>Recorded when an order is completed. Nukkora does not collect this money automatically. Totals cover up to 1,000 orders.</p>
      {shops.data.map((s) => (
        <form key={s.id} action={setCommission} className="flex flex-wrap items-end gap-3 border-b pb-3">
          <input type="hidden" name="shop" value={s.id} />
          <p className="w-full"><span className="font-bold">{s.name}</span> · recorded {rupees(earned.data.filter((c) => c.shop_id === s.id).reduce((sum, c) => sum + Math.round(c.amount * 100), 0) / 100)}</p>
          <label className="label">Percent<input className="field" name="percent" type="number" min="0" max="30" step="0.01" required
            defaultValue={rates.data.find((r) => r.shop_id === s.id)?.percent ?? 0} /></label>
          <button className="button">Save</button>
        </form>
      ))}
    </div>
  );
}
