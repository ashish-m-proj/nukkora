import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";
import { rupees } from "@/lib/money";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  // Filtered to the customer's own: shop owners can also read their shop's orders.
  const { data, error } = await supabase.from("orders").select("id, status, total, created_at, shops(name)")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Your orders</h1>
      {data.length === 0 && <p>No orders yet. <Link className="underline" href="/">Find a shop</Link></p>}
      <ul>
        {data.map((o) => (
          <li key={o.id} className="border-b">
            <Link href={`/orders/${o.id}`} className="flex justify-between gap-4 py-3">
              <span><span className="font-bold">{[o.shops].flat()[0]?.name ?? "Shop"}</span><br />{orderTime(o.created_at)} · {statusText[o.status]}</span>
              <span className="font-bold">{rupees(o.total)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
