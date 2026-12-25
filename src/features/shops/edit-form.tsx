"use client";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { updateShop, type ProfileState } from "@/features/shops/profile-actions";

type Props = {
  shop: { id: string; name: string; category: string; locality_id: string; address_line: string };
  phone: string;
  locked: boolean;
  localities: { id: string; name: string }[];
};

export function EditForm({ shop, phone, locked, localities }: Props) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateShop, {});
  const [, startTransition] = useTransition();
  const [spot, setSpot] = useState({ lat: "", lng: "" });
  const [note, setNote] = useState("Press only if the saved location is wrong, while standing at the shop.");

  function locate() {
    setNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setSpot({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) });
        setNote(`New location captured, accurate to about ${Math.round(coords.accuracy)} m. Save to keep it.`);
      },
      () => setNote("Could not get your location. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <input type="hidden" name="shop" value={shop.id} />
      {locked ? (
        <p>This shop is approved, so only the phone number and photo can be changed here.</p>
      ) : (
        <>
          <label className="label">Shop name<input className="field" name="name" defaultValue={shop.name} minLength={2} maxLength={80} required /></label>
          <label className="label">Category<select className="field" name="category" defaultValue={shop.category}>
            <option value="grocery">Grocery</option><option value="fruits">Fruits</option>
            <option value="vegetables">Vegetables</option><option value="stationery">Stationery</option>
          </select></label>
          <label className="label">Neighbourhood<select className="field" name="locality" defaultValue={shop.locality_id}>
            {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select></label>
          <label className="label">Shop address<input className="field" name="address" defaultValue={shop.address_line} minLength={5} maxLength={200} required /></label>
          <input type="hidden" name="lat" value={spot.lat} /><input type="hidden" name="lng" value={spot.lng} />
          <button type="button" className="button" onClick={locate}>Update location</button>
          <p role="status">{note}</p>
        </>
      )}
      <label className="label">Owner’s mobile number<input className="field" name="phone" type="tel" inputMode="numeric" defaultValue={phone} pattern="[6-9][0-9]{9}" maxLength={10} required /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.saved && <p role="status">Saved.</p>}
      <button className="button" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
