"use client";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { submitShop, type ShopState } from "@/features/shops/actions";

export function ShopForm({ localities }: { localities: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<ShopState, FormData>(submitShop, {});
  const [, startTransition] = useTransition();
  const [spot, setSpot] = useState({ lat: "", lng: "" });
  const [note, setNote] = useState("Stand at your shop, then press the button.");

  function locate() {
    setNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setSpot({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) });
        setNote(`Location captured, accurate to about ${Math.round(coords.accuracy)} m.`);
      },
      () => setNote("Could not get your location. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  // Submitting this way keeps what was typed if the server returns an error.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-3xl font-extrabold">Register your shop</h1>
      <label className="label">Shop name<input className="field" name="name" minLength={2} maxLength={80} required /></label>
      <label className="label">Category<select className="field" name="category" required>
        <option value="grocery">Grocery</option><option value="fruits">Fruits</option>
        <option value="vegetables">Vegetables</option><option value="stationery">Stationery</option>
      </select></label>
      <label className="label">Neighbourhood<select className="field" name="locality" required>
        {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select></label>
      <label className="label">Shop address<input className="field" name="address" minLength={5} maxLength={200} required /></label>
      <label className="label">Owner’s mobile number<input className="field" name="phone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} required /></label>
      <input type="hidden" name="lat" value={spot.lat} /><input type="hidden" name="lng" value={spot.lng} />
      <button type="button" className="button" onClick={locate}>Use my current location</button>
      <p role="status">{note}</p>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      <button className="button" disabled={pending || !spot.lat}>{pending ? "Submitting…" : "Submit for review"}</button>
    </form>
  );
}
