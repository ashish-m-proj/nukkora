import { requireAdmin } from "@/features/auth/guards";
import { removeReview } from "@/features/social/actions";

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("reviews").select("id, rating, comment, shops(name)")
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Latest reviews</h1>
      {data.length === 0 && <p>No reviews yet.</p>}
      {data.map((r) => (
        <form key={r.id} action={removeReview} className="space-y-1 border-b pb-3">
          <input type="hidden" name="review" value={r.id} />
          <p className="font-bold">{[r.shops].flat()[0]?.name} · {r.rating} of 5</p>
          {r.comment && <p>{r.comment}</p>}
          <button className="underline">Remove</button>
        </form>
      ))}
    </div>
  );
}
