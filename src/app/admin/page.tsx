import { requireAdmin } from "@/features/auth/guards";
import { reviewShop } from "@/features/shops/actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shops")
    .select("id, name, category, address_line, photo_path, latitude, longitude, localities(name), shop_private(owner_phone)")
    .eq("status", "pending").order("created_at").limit(50);
  if (error) throw error;
  return (
    <div className="space-y-6">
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
