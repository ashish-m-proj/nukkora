import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";
import { rupees } from "@/lib/money";
import { active } from "@/components/dash";
import { ReorderButton } from "@/features/social/reorder-button";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  // Filtered to the customer's own: shop owners can also read their shop's orders.
  const { data, error } = await supabase.from("orders").select("id, status, total, created_at, shops(name)")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;

  const groups = [["In progress", data.filter((o) => active.includes(o.status))], ["Past orders", data.filter((o) => !active.includes(o.status))]] as const;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="page-title">Your orders</h1>
      {data.length === 0 && <p>No orders yet. <Link className="underline" href="/">Find a shop</Link></p>}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="space-y-3">
          <h2 className="section-title">{title}</h2>
          <ul className="space-y-3">
            {list.map((o) => (
              <li key={o.id} className={`rounded-xl border border-brand/15 p-4 ${title === "In progress" ? "bg-cream" : "bg-paper"}`}>
                <Link href={`/orders/${o.id}`} className="flex justify-between gap-4">
                  <span className="min-w-0"><strong className="block font-serif text-lg">{[o.shops].flat()[0]?.name ?? "Shop"}</strong><span className="block text-sm font-semibold">{statusText[o.status]}</span><span className="block text-sm text-ink/60">{orderTime(o.created_at)}</span></span>
                  <strong className="font-serif text-xl tabular-nums text-brand">{rupees(o.total)}</strong>
                </Link>
                {(o.status === "completed" || o.status === "cancelled") && <div className="mt-3"><ReorderButton order={o.id} /></div>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
