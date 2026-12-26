import { requireAdmin } from "@/features/auth/guards";
import { reviewChange } from "@/features/extras/actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("shop_change_requests")
    .select("id, name, address_line, latitude, longitude, shops(name, address_line)").eq("status", "pending").order("created_at");
  if (error) throw error;
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Shop change requests</h1>
      {data.length === 0 && <p>Nothing to review.</p>}
      {data.map((r) => (
        <form key={r.id} action={reviewChange} className="space-y-1 border-b pb-3">
          <input type="hidden" name="request" value={r.id} />
          <p>Now: {[r.shops].flat()[0]?.name}, {[r.shops].flat()[0]?.address_line}</p>
          <p className="font-bold">Asked: {r.name}, {r.address_line}</p>
          {r.latitude !== null && <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}>Check the new location</a>}
          <div className="flex gap-4">
            <button className="button" name="decision" value="approve">Approve</button>
            <button className="underline" name="decision" value="reject">Reject</button>
          </div>
        </form>
      ))}
    </div>
  );
}
