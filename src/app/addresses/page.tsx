import { requireUser } from "@/features/auth/guards";
import { deleteAddress } from "@/features/ordering/extra-actions";

export default async function Page() {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("addresses").select("id, line1").eq("user_id", userId).order("created_at");
  if (error) throw error;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-3xl font-extrabold">Saved addresses</h1>
      {data.length === 0 && <p>None yet. You can save one during checkout.</p>}
      {data.map((a) => (
        <form key={a.id} action={deleteAddress} className="flex justify-between gap-4 border-b py-3">
          <input type="hidden" name="address" value={a.id} /><span>{a.line1}</span><button className="underline">Delete</button>
        </form>
      ))}
    </div>
  );
}
