import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { signOut } from "@/features/auth/actions";
export default async function Page() {
  const { supabase } = await requireUser();
  const unread = (await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="page-title">Your account</h1>
      <ul className="card divide-y divide-brand/10">
        {[["/notifications", `Notifications${unread > 0 ? ` (${unread} new)` : ""}`], ["/orders", "Your orders"], ["/saved", "Saved shops"], ["/addresses", "Saved addresses"]].map(([href, label]) => (
          <li key={href}><Link className="flex justify-between p-4 font-semibold hover:bg-cream" href={href}>{label}<span aria-hidden="true">›</span></Link></li>
        ))}
      </ul>
      <form action={signOut}><button className="button-quiet w-full !text-danger">Log out</button></form>
    </div>);
}
