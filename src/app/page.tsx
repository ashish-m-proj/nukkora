import Link from "next/link";
import { z } from "zod";
import { LocationPicker } from "@/features/discovery/location-picker";
import { createClient } from "@/lib/supabase/server";

const search = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  area: z.uuid().optional(),
});

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = search.safeParse(await searchParams);
  const { lat, lng, area } = parsed.success ? parsed.data : {};
  const near = lat !== undefined && lng !== undefined;
  const supabase = await createClient();
  const [shops, localities] = await Promise.all([
    supabase.rpc("nearby_shops", near ? { p_lat: lat, p_lng: lng } : { p_locality: area }),
    supabase.from("localities").select("id, name").eq("is_active", true).order("name"),
  ]);
  if (shops.error) throw shops.error;
  if (localities.error) throw localities.error;
  const list = shops.data as {
    id: string; name: string; category: string; address_line: string;
    photo_path: string | null; locality: string; distance_m: number | null;
  }[];

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-extrabold">Your neighbourhood shops, online.</h1>
      <LocationPicker localities={localities.data} selected={area ?? ""} />
      <h2 className="text-xl font-bold">{near ? "Shops within 5 km" : "Shops"}</h2>
      {list.length === 0 && <p>{near ? "No shops near you yet. Try choosing a neighbourhood." : "No shops here yet. We are just getting started."}</p>}
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((s) => (
          <li key={s.id}>
            <Link href={`/shop/${s.id}`} className="block space-y-1">
              {s.photo_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl}
                  alt="" loading="lazy" className="aspect-video w-full rounded-lg object-cover" />
              ) : <div className="aspect-video w-full rounded-lg bg-ink/10" />}
              <h3 className="text-lg font-bold">{s.name}</h3>
              <p className="capitalize">{s.category} · {s.locality}
                {s.distance_m !== null && ` · ${(s.distance_m / 1000).toFixed(1)} km`}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p><Link className="underline" href="/merchant">Own a shop? List it on Nukkora</Link></p>
    </div>
  );
}
