import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { signOut } from "@/features/auth/actions";
export default async function Page() {
  const { supabase } = await requireUser();
  const unread = (await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null)).count ?? 0;
  return (<div className="space-y-4"><h1 className="text-3xl font-extrabold">Your account</h1>
    <p><Link className="underline" href="/notifications">Notifications{unread > 0 && ` (${unread} new)`}</Link></p>
    <p><Link className="underline" href="/orders">Your orders</Link></p>
    <p><Link className="underline" href="/saved">Saved shops</Link></p>
    <p><Link className="underline" href="/addresses">Saved addresses</Link></p>
    <form action={signOut}><button className="button">Log out</button></form></div>);
}
