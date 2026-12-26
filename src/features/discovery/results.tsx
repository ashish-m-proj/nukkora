import Link from "next/link";

export type Match = {
  listing_id: string; product: string; unit: string; unit_quantity: number; price: number;
  shop_id: string; shop: string; distance_m: number | null;
};

// 1000 gram and 1 kg are the same size, so they are compared together.
function size({ unit, unit_quantity }: Match) {
  if (unit === "gram" && unit_quantity >= 1000) return `${unit_quantity / 1000} kg`;
  if (unit === "ml" && unit_quantity >= 1000) return `${unit_quantity / 1000} litre`;
  return `${unit_quantity} ${unit}`;
}

export function Results({ matches }: { matches: Match[] }) {
  // Grouped by name, because two shops can have added the same item separately.
  const groups = new Map<string, Match[]>();
  for (const m of matches) {
    const key = `${m.product.toLowerCase()} · ${size(m)}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }

  return (
    <ul className="mx-auto max-w-2xl space-y-6">
      {[...groups].map(([key, offers]) => (
        <li key={key}>
          <h3 className="text-lg font-bold">{offers[0].product} · {size(offers[0])}</h3>
          <ul>
            {offers.sort((a, b) => a.price - b.price).map((o) => (
              <li key={o.listing_id} className="border-b">
                <Link href={`/shop/${o.shop_id}`} className="flex justify-between gap-4 py-3">
                  <span>{o.shop}{o.distance_m !== null && ` · ${(o.distance_m / 1000).toFixed(1)} km`}</span>
                  <span className="font-bold">₹{Number(o.price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
