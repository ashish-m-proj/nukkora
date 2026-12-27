import { requireUser } from "@/features/auth/guards";
import { deleteAddress } from "@/features/ordering/extra-actions";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("addresses").select("id, line1").eq("user_id", userId).order("created_at");
  if (error) throw error;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="page-title">Saved addresses</h1>
      {data.length === 0 && <p className="rounded-xl bg-cream p-8 text-center">No addresses yet. You can save one during checkout.</p>}
      {data.map((a) => (
        <form key={a.id} action={deleteAddress} className="flex justify-between gap-4 row">
          <input type="hidden" name="address" value={a.id} /><span>{a.line1}</span><details className="shrink-0 text-right"><summary className="cursor-pointer text-sm font-semibold underline">Delete</summary><button className="button-quiet mt-2 !text-danger">Confirm delete</button></details>
        </form>
      ))}
    </div>
  );
}
