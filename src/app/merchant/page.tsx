import Link from "next/link";
import { requireUser } from "@/features/auth/guards";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("shop_members")
    .select("shops(id, name, status, rejection_reason)").eq("user_id", userId);
  if (error) throw error;
  const shops = data.flatMap((row) => row.shops);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Your shops</h1>
      {shops.length === 0 && <p>No shop is linked to this account yet.</p>}
      <ul className="space-y-3">{shops.map((s) => (
        <li key={s.id}><strong>{s.name}</strong>: {s.status === "pending" ? "waiting for review" : s.status}
          {s.rejection_reason && <p>Reason: {s.rejection_reason}</p>}
          {" "}<Link className="underline" href={`/merchant/${s.id}`}>Edit and add photo</Link></li>
      ))}</ul>
      {!shops.some((s) => s.status === "pending") && <Link className="underline" href="/merchant/new">Register a shop</Link>}
    </div>
  );
}
