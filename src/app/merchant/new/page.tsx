import { requireUser } from "@/features/auth/guards";
import { ShopForm } from "@/features/shops/shop-form";

export default async function Page() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("localities").select("id, name").order("name");
  if (error) throw error;
  return <ShopForm localities={data} />;
}
