import { requireAdmin } from "@/features/auth/guards";
import { reviewChange } from "@/features/extras/actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shop_change_requests")
    .select("id, name, address_line, latitude, longitude, shops(name, address_line)").eq("status", "pending").order("created_at");
  if (error) throw error;
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="page-title">Shop change requests</h1>
      {data.length === 0 && <p>Nothing to review.</p>}
      {data.map((r) => (
        <form key={r.id} action={reviewChange} className="space-y-1 row">
          <input type="hidden" name="request" value={r.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <p><span className="block text-xs text-ink/60">Now</span>{[r.shops].flat()[0]?.name}, {[r.shops].flat()[0]?.address_line}</p>
            <p className="rounded-lg bg-cream p-3 font-bold"><span className="block text-xs font-normal">Requested</span>{r.name}, {r.address_line}</p>
          </div>
          {r.latitude !== null && <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}>Check the new location</a>}
          <div className="flex gap-4">
            <button className="button" name="decision" value="approve">Approve</button>
            <button className="button-quiet" name="decision" value="reject">Reject</button>
          </div>
        </form>
      ))}
    </div>
  );
}
