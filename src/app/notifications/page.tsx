import Link from "next/link";
import { EnableAlerts } from "@/features/push/enable";
import { requireUser } from "@/features/auth/guards";
import { orderTime, statusText } from "@/features/ordering/status";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("notifications")
    .select("id, order_id, for_shop, status, read_at, created_at, orders(shop_id, shops(name))")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  // Marked after loading, so this visit still shows which ones are new.
  await supabase.rpc("read_notifications");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="page-title">Notifications</h1>
      <EnableAlerts publicKey={process.env.VAPID_PUBLIC_KEY} />
      {data.length === 0 && <p>Nothing yet.</p>}
      <ul className="space-y-2">{data.map((n) => {
        const order = [n.orders].flat()[0];
        const shop = [order?.shops].flat()[0]?.name;
        const what = n.for_shop ? (n.status === "pending" ? "New order" : "Customer cancelled an order") : statusText[n.status];
        return (
          <li key={n.id} className={`rounded-xl border p-4 ${n.read_at ? "border-brand/15 bg-paper" : "border-marigold bg-cream"}`}>
            <Link className="block" href={n.for_shop ? `/merchant/${order?.shop_id}/orders` : `/orders/${n.order_id}`}>
              <span className={n.read_at ? "" : "font-bold"}>{!n.read_at && "New: "}{what} · {shop}</span><br />{orderTime(n.created_at)}
            </Link>
          </li>
        );
      })}</ul>
    </div>
  );
}
