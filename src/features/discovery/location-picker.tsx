"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { localities: { id: string; name: string }[]; selected: string; query: string };

export function LocationPicker({ localities, selected, query }: Props) {
  const router = useRouter();
  const [note, setNote] = useState("");

  // Changing the place keeps the current search.
  function show(place: Record<string, string>) {
    const params = new URLSearchParams(query ? { ...place, q: query } : place).toString();
    router.push(params ? `/?${params}` : "/");
  }

  function locate() {
    setNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setNote("");
        // Three decimals is about 100 m: enough to sort shops without keeping an exact address.
        show({ lat: coords.latitude.toFixed(3), lng: coords.longitude.toFixed(3) });
      },
      () => setNote("Could not get your location. Choose a neighbourhood instead."),
      { timeout: 15000 },
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button className="button !py-2" onClick={locate}>Use my location</button>
        <label className="flex items-center gap-2 font-semibold">Neighbourhood
          <select className="field !py-2" value={selected} onChange={(e) => show(e.target.value ? { area: e.target.value } : {})}>
            {selected === "near" && <option value="near" disabled>Near me</option>}
            <option value="">All neighbourhoods</option>
            {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="text-sm empty:hidden">{note}</p>
    </div>
  );
}
