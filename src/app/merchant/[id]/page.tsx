import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/guards";
import { EditForm } from "@/features/shops/edit-form";
import { PhotoForm } from "@/features/shops/photo-form";
import { SettingsForm } from "@/features/ordering/settings-form";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, userId } = await requireUser();
  // Approved shops are readable by anyone, so check membership explicitly.
  const member = await supabase.from("shop_members").select("shop_id")
    .eq("shop_id", id.data).eq("user_id", userId).maybeSingle();
  if (member.error) throw member.error;
  if (!member.data) notFound();
  const [shop, contact, localities] = await Promise.all([
    supabase.from("shops").select("id, name, category, locality_id, address_line, status, rejection_reason, photo_path, accepting_orders, delivery_enabled, delivery_fee, min_delivery_order, delivery_radius_km")
      .eq("id", id.data).single(),
    supabase.from("shop_private").select("owner_phone").eq("shop_id", id.data).single(),
    supabase.from("localities").select("id, name").order("name"),
  ]);
  if (shop.error) throw shop.error;
  if (contact.error) throw contact.error;
  if (localities.error) throw localities.error;
  const s = shop.data;
  const photo = s.photo_path && supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl font-extrabold">{s.name}</h1>
      <Link className="button inline-block" href={`/merchant/${s.id}/products`}>Manage products</Link>
      <Link className="button ml-3 inline-block" href={`/merchant/${s.id}/orders`}>Orders</Link>
      {s.status === "rejected" && <p>Rejected: {s.rejection_reason}. Fix it and save to send it for review again.</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt={`Front of ${s.name}`} className="w-full rounded-lg" />}
      {s.status === "approved" && <SettingsForm shop={s} />}
      <PhotoForm shop={s.id} />
      <EditForm shop={s} phone={contact.data.owner_phone} locked={s.status !== "pending" && s.status !== "rejected"} localities={localities.data} />
    </div>
  );
}
