import Link from "next/link";
import { z } from "zod";
import { LocationPicker } from "@/features/discovery/location-picker";
import { Results, type Match } from "@/features/discovery/results";
import { createClient } from "@/lib/supabase/server";

const search = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  area: z.uuid().optional(),
  type: z.enum(["grocery", "fruits", "vegetables", "stationery"]).optional().catch(undefined),
  q: z.string().trim().max(60).catch("").default(""),
});

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = search.safeParse(await searchParams);
  const { lat, lng, area, type, q = "" } = parsed.success ? parsed.data : {};
  const near = lat !== undefined && lng !== undefined;
  const searching = q.length >= 2;
  const place = near ? { p_lat: lat, p_lng: lng } : { p_locality: area };
  const supabase = await createClient();
  const [shops, localities, matches] = await Promise.all([
    supabase.rpc("nearby_shops", place),
    supabase.from("localities").select("id, name").eq("is_active", true).order("name"),
    searching ? supabase.rpc("search_listings", { p_query: q, ...place }) : null,
  ]);
  if (shops.error) throw shops.error;
  if (localities.error) throw localities.error;
  if (matches?.error) throw matches.error;
  const found = (matches?.data ?? []) as Match[];
  const all = shops.data as {
    id: string; name: string; category: string; address_line: string;
    photo_path: string | null; locality: string; distance_m: number | null;
  }[];
  const list = searching ? all.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))
    : type ? all.filter((s) => s.category === type) : all;
  const browse = (category?: string) => ({
    pathname: "/",
    query: { ...(near ? { lat, lng } : area ? { area } : {}), ...(category ? { type: category } : {}) },
  });

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-brand/10 bg-cream p-6 text-brand md:p-12">
        <h1 className="max-w-md text-3xl font-bold md:text-4xl">Handpicked local staples and fresh harvests</h1>
        <p className="mt-3">Order from shops you know. Pick up or get it delivered.</p>
        <a href="#shops" className="mt-5 hidden rounded-full sm:inline-block bg-brand px-5 py-2.5 font-bold text-white">Explore shops</a>
      </section>
      <form action="/" role="search" className="flex max-w-2xl gap-3">
        {near ? <><input type="hidden" name="lat" value={lat} /><input type="hidden" name="lng" value={lng} /></>
          : area && <input type="hidden" name="area" value={area} />}
        <input key={q} className="field min-w-0 flex-1" type="search" name="q" defaultValue={q} minLength={2} maxLength={60}
          aria-label="Search products and shops" placeholder="Search atta, pens, tomatoes…" />
        <button className="button">Search</button>
      </form>
      <LocationPicker localities={localities.data} selected={near ? "near" : area ?? ""} query={q} />
      {!searching && (
        <nav aria-label="Shop type" className="flex gap-6 overflow-x-auto border-b border-brand/15">
          {[undefined, "grocery", "fruits", "vegetables", "stationery"].map((c) => (
            <Link key={c ?? "all"} href={browse(c)} aria-current={type === c ? "page" : undefined}
              className={`shrink-0 border-b-2 pb-2 capitalize ${type === c ? "border-brand font-bold text-brand" : "border-transparent"}`}>{c ?? "All"}</Link>
          ))}
        </nav>
      )}
      {searching && (
        <>
          <h2 className="text-xl font-bold">Products matching “{q}”{near && " within 5 km"}</h2>
          {found.length === 0 ? <p>No products found. Try a shorter word or another neighbourhood.</p> : <Results matches={found} />}
        </>
      )}
      {(!searching || list.length > 0) && <h2 className="text-xl font-bold">{searching ? "Matching shops" : near ? "Shops within 5 km" : "Shops"}</h2>}
      {!searching && list.length === 0 && <p>{near ? "No shops near you yet. Try choosing a neighbourhood." : "No shops here yet. We are just getting started."}</p>}
      <ul id="shops" className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {list.map((s) => (
          <li key={s.id}>
            <Link href={`/shop/${s.id}`} className="card block h-full overflow-hidden">
              {s.photo_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={supabase.storage.from("shop-photos").getPublicUrl(s.photo_path).data.publicUrl}
                  alt="" loading="lazy" className="aspect-video w-full object-cover" />
              ) : <div className="grid aspect-video place-items-center bg-cream font-serif text-3xl font-bold text-brand">{s.name.charAt(0)}</div>}
              <h3 className="px-3 pt-2 font-bold">{s.name}</h3>
              <p className="px-3 pb-3 text-sm capitalize text-ink/70">{s.category} · {s.locality}
                {s.distance_m !== null && ` · ${(s.distance_m / 1000).toFixed(1)} km`}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p><Link className="underline" href="/merchant">Own a shop? List it on Nukkora</Link></p>
    </div>
  );
}
