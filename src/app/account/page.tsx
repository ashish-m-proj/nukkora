import Link from "next/link";
import { requireUser } from "@/features/auth/guards";
import { signOut } from "@/features/auth/actions";
export default async function Page() {
  await requireUser();
  return (<div className="space-y-4"><h1 className="text-3xl font-extrabold">Your account</h1>
    <p><Link className="underline" href="/orders">Your orders</Link></p>
    <form action={signOut}><button className="button">Log out</button></form></div>);
}
