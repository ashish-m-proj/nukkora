import { requireUser } from "@/features/auth/guards";
import { ShopForm } from "@/features/shops/shop-form";

export default async function Page() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("localities").select("id, name").order("name");
  if (error) throw error;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="page-title">Open your shop on Nukkora</h1>
      <div className="grid items-start gap-6 md:grid-cols-[1fr_2fr]">
        <aside className="rounded-xl bg-cream p-5 text-sm"><h2 className="text-lg font-bold text-brand">What happens next</h2><p className="mt-2">Send your shop details. Our team reviews them, and customers can find your shop once it is approved.</p></aside>
        <div className="card p-6"><ShopForm localities={data} /></div>
      </div>
    </div>
  );
}
