import Link from "next/link";
import { rupees } from "@/lib/money";
import { requireAdmin } from "@/features/auth/guards";
import { reviewShop } from "@/features/shops/actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shops")
    .select("id, name, category, address_line, photo_path, latitude, longitude, localities(name), shop_private(owner_phone)")
    .eq("status", "pending").order("created_at").limit(50);
  if (error) throw error;
  const overview = await supabase.rpc("admin_overview");
  if (overview.error) throw overview.error;
  const n = overview.data as Record<string, number>;
  const complaints = await supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open");
  if (complaints.error) throw complaints.error;
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Live shops", n.approved_shops], ["Orders today", n.orders_today], ["Unfinished orders", n.open_orders], ["Completed, 30 days", rupees(n.completed_value_30_days)]].map(([name, value]) => (
          <div key={name} className="card p-4"><dt className="text-sm text-ink/70">{name}</dt><dd className="font-serif text-2xl font-bold">{value}</dd></div>
        ))}
      </dl>
      {n.waiting_too_long > 0 && <p className="text-danger"><Link className="underline" href="/admin/orders">{n.waiting_too_long} order(s) waiting over 15 minutes. Call the shop.</Link></p>}
      {!!complaints.count && <p className="text-danger"><Link className="underline" href="/admin/complaints">{complaints.count} open complaint(s)</Link></p>}
      <h1 className="text-3xl font-extrabold">Shops waiting for review</h1>
      {data.length === 0 && <p>Nothing to review.</p>}
      {data.map((s) => (
        <section key={s.id} className="space-y-2 border-b pb-4">
          <h2 className="text-xl font-bold">{s.name}</h2>
          <p>{s.category} · {[s.localities].flat()[0]?.name} · {s.address_line}</p>
          <p>Phone: {[s.shop_private].flat()[0]?.owner_phone} · <a className="underline" target="_blank" rel="noreferrer"
            href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}>View on map</a></p>
          {s.photo_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl}
              alt={`Front of ${s.name}`} className="w-full max-w-sm rounded-lg" />
          ) : <p>No photo yet.</p>}
          <form action={reviewShop} className="flex flex-wrap gap-2">
            <input type="hidden" name="shop" value={s.id} />
            <input className="field" name="reason" required minLength={3} maxLength={200} aria-label="Reason for rejection" placeholder="Reason (needed to reject)" />
            <button className="button" name="decision" value="approve" formNoValidate>Approve</button>
            <button className="button" name="decision" value="reject">Reject</button>
          </form>
        </section>
      ))}
    </div>
  );
}
