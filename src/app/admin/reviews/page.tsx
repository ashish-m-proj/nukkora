import { requireAdmin } from "@/features/auth/guards";
import { Bars, monthsBack, Panel, Stats } from "@/components/ui";
import { removeReview } from "@/features/social/actions";

const date = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function Page({ searchParams }: { searchParams: Promise<{ rating?: string }> }) {
  const rating = Number((await searchParams).rating) || 0;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("reviews").select("id, rating, comment, created_at, shops(name)").order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  const average = data.length ? (data.reduce((t, r) => t + r.rating, 0) / data.length).toFixed(1) : "None";
  const shown = data.filter((r) => !rating || r.rating === rating);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-brand">Reviews</h1>
      <Stats items={[["Average rating", average, "Out of 5"], ["Reviews", data.length, "Latest 1,000 at most"], ["With comments", data.filter((r) => r.comment).length], ["2 stars or lower", data.filter((r) => r.rating <= 2).length]]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Rating distribution">
          {[5, 4, 3, 2, 1].map((n) => {
            const count = data.filter((r) => r.rating === n).length;
            return <a key={n} href={`?rating=${n}`} className="flex items-center gap-3 py-2 text-sm"><span className="w-10">{n} ★</span><span className="h-2.5 flex-1 rounded-full bg-brand/10"><span className="block h-full rounded-full bg-marigold" style={{ width: `${data.length ? (count / data.length) * 100 : 0}%` }} /></span><span className="w-8 text-right">{count}</span></a>;
          })}
        </Panel>
        <Panel title="Reviews per month"><Bars data={monthsBack(6).map((m) => [m, data.filter((r) => r.created_at.startsWith(m)).length])} /></Panel>
      </div>
      <Panel title={rating ? `${rating} star reviews` : "Recent reviews"}>
        {rating > 0 && <a className="text-sm underline" href="/admin/reviews">Show all</a>}
        {shown.length === 0 && <p className="py-6 text-center text-sm">No reviews to show.</p>}
        <ul className="divide-y divide-brand/10 text-sm">{shown.slice(0, 50).map((r) => (
          <li key={r.id} className="grid gap-2 py-3 md:grid-cols-[1fr_2fr_10rem]">
            <p><strong className="block">{[r.shops].flat()[0]?.name}</strong><span className="text-marigold" aria-label={`${r.rating} of 5`}>{"★".repeat(r.rating)}</span> {date(r.created_at)}</p>
            <p>{r.comment ?? <span className="text-ink/50">No comment</span>}</p>
            <details className="md:text-right"><summary className="cursor-pointer font-semibold">Moderate</summary><form action={removeReview}><input type="hidden" name="review" value={r.id} /><button className="button-quiet mt-2 !text-danger">Remove review</button></form></details>
          </li>
        ))}</ul>
      </Panel>
    </div>
  );
}
