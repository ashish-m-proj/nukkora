import Link from "next/link";
import { requireUser } from "@/features/auth/guards";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("shop_members")
    .select("shops(id, name, status, rejection_reason)").eq("user_id", userId);
  if (error) throw error;
  const shops = data.flatMap((row) => row.shops);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-2xl bg-brand p-6 text-paper md:p-8">
        <h1 className="page-title !border-white/25 !text-paper">Your shops</h1>
        <p className="mt-1 text-cream">Manage orders, products and shop details.</p>
      </header>
      {shops.length === 0 && <p className="card p-6 text-center">No shop is linked to this account yet. Register yours to start selling.</p>}
      <ul className="space-y-3">{shops.map((s) => (
        <li key={s.id} className="card space-y-4 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-cream font-serif text-2xl font-bold text-brand">{s.name.charAt(0)}</span>
            <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{s.name}</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${s.status === "approved" ? "bg-green-100 text-green-900" : s.status === "pending" ? "bg-amber-100 text-amber-900" : "bg-red-50 text-danger"}`}>{s.status === "pending" ? "Waiting for review" : s.status}</span>
          </div>
          {s.status === "pending" && <p className="text-sm">Add a shopfront photo in Settings. It is needed for approval.</p>}
          {s.status === "rejected" && s.rejection_reason && <p className="text-sm text-danger">Reason: {s.rejection_reason}</p>}
          <nav aria-label={`Manage ${s.name}`} className="grid grid-cols-2 gap-2 text-center text-sm font-bold sm:grid-cols-4">
            <Link className="rounded-lg bg-brand py-2.5 text-white" href={`/merchant/${s.id}`}>Dashboard</Link>
            {[["orders", "Orders"], ["products", "Products"], ["settings", "Settings"]].map(([path, label]) => (
              <Link key={path} className="rounded-lg border border-brand/20 py-2.5 hover:bg-cream" href={`/merchant/${s.id}/${path}`}>{label}</Link>
            ))}
          </nav>
        </li>
      ))}</ul>
      {!shops.some((s) => s.status === "pending") && <Link className="button block text-center" href="/merchant/new">Register a shop</Link>}
    </div>
  );
}
