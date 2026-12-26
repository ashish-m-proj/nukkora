"use client";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { placeOrder, type OrderState } from "@/features/ordering/place-order";
import { rupees } from "@/lib/money";

type Address = { id: string; line1: string; latitude: number | null; longitude: number | null };
type Props = { subtotal: number; delivery: boolean; fee: number; minimum: number; radius: number; addresses: Address[] };

export function CheckoutForm({ subtotal, delivery, fee, minimum, radius, addresses }: Props) {
  const [address, setAddress] = useState("");
  const [state, action, pending] = useActionState<OrderState, FormData>(placeOrder, {});
  const [, startTransition] = useTransition();
  const [fulfilment, setFulfilment] = useState("pickup");
  const [place, setPlace] = useState<{ lat: number; lng: number }>();
  const [note, setNote] = useState("");
  const delivering = fulfilment === "delivery";
  const belowMinimum = subtotal < minimum;
  const total = Math.round((subtotal + (delivering ? fee : 0)) * 100) / 100;

  function locate() {
    setNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setPlace({ lat: coords.latitude, lng: coords.longitude }); setNote("Location added."); },
      () => setNote("Could not get your location. Allow location access, or choose pickup."),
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
      <fieldset className="space-y-2">
        <legend className="font-semibold">How do you want it?</legend>
        <label className="flex gap-2"><input type="radio" name="fulfilment" value="pickup" checked={!delivering} onChange={() => setFulfilment("pickup")} />Pick up from the shop</label>
        {delivery && <label className="flex gap-2"><input type="radio" name="fulfilment" value="delivery" checked={delivering} disabled={belowMinimum} onChange={() => setFulfilment("delivery")} />
          Delivery, {rupees(fee)} (within {radius} km)</label>}
        {delivery && belowMinimum && <p>Delivery needs items worth at least {rupees(minimum)}.</p>}
      </fieldset>
      <label className="label">Your name<input className="field" name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>
      <label className="label">Mobile number<input className="field" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit mobile number" required /></label>
      {delivering && <>
        {addresses.length > 0 && <label className="label">Use a saved address<select className="field" defaultValue="" onChange={(e) => {
          const a = addresses.find((x) => x.id === e.target.value);
          setAddress(a?.line1 ?? "");
          setPlace(a && a.latitude !== null && a.longitude !== null ? { lat: a.latitude, lng: a.longitude } : undefined);
          setNote("");
        }}>
          <option value="">New address</option>
          {addresses.map((a) => <option key={a.id} value={a.id}>{a.line1}</option>)}
        </select></label>}
        <label className="label">Delivery address<textarea className="field" name="address" autoComplete="street-address" minLength={10} maxLength={300} required value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label className="flex gap-2"><input type="checkbox" name="save" />Save this address</label>
        <p>Press this while you are at the delivery address.</p>
        <button type="button" className="underline self-start" onClick={locate}>Share my location</button>
        <p role="status">{note}</p>
        {place && <><input type="hidden" name="lat" value={place.lat} /><input type="hidden" name="lng" value={place.lng} /></>}
      </>}
      <label className="label">Pay the shop by<select className="field" name="payment">
        <option value="cash">Cash</option><option value="upi">UPI</option>
      </select></label>
      <label className="label">Note for the shop (optional)<input className="field" name="note" maxLength={300} /></label>
      <input type="hidden" name="total" value={total} />
      <p className="text-xl font-bold">Total: {rupees(total)}</p>
      <p>You pay when you {delivering ? "receive the order" : "collect it"}.</p>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      <button className="button" disabled={pending || (delivering && !place)}>{pending ? "Placing order…" : "Place order"}</button>
    </form>
  );
}
