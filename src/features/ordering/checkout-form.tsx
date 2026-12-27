"use client";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { placeOrder, type OrderState } from "@/features/ordering/place-order";
import { rupees } from "@/lib/money";

type Address = { id: string; line1: string; latitude: number | null; longitude: number | null };
type Props = { subtotal: number; delivery: boolean; fee: number; minimum: number; radius: number; addresses: Address[] };

const heading = "mb-3 font-serif text-xl font-bold text-brand";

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
    <form onSubmit={submit} className="space-y-8">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className={heading}>1. How do you want it?</legend>
        <label className="flex cursor-pointer gap-3 rounded-xl border border-brand/20 bg-paper p-4 font-semibold has-[:checked]:border-brand has-[:checked]:bg-cream has-[:checked]:ring-1 has-[:checked]:ring-brand"><input type="radio" name="fulfilment" value="pickup" checked={!delivering} onChange={() => setFulfilment("pickup")} />Pick up from the shop</label>
        {delivery && <label className="flex cursor-pointer gap-3 rounded-xl border border-brand/20 bg-paper p-4 font-semibold has-[:checked]:border-brand has-[:checked]:bg-cream has-[:checked]:ring-1 has-[:checked]:ring-brand"><input type="radio" name="fulfilment" value="delivery" checked={delivering} disabled={belowMinimum} onChange={() => setFulfilment("delivery")} />
          Delivery, {rupees(fee)} (within {radius} km)</label>}
        {delivery && belowMinimum && <p>Delivery needs items worth at least {rupees(minimum)}.</p>}
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className={heading}>2. Your details</legend>
        <label className="label">Your name<input className="field" name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>
      <label className="label">Mobile number<input className="field" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit mobile number" required /></label>
      </fieldset>
      {delivering && <fieldset className="space-y-3">
        <legend className={heading}>3. Delivery address</legend>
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
        <p className="text-sm text-ink/70">Press this while you are at the delivery address.</p>
        <button type="button" className="button-quiet" onClick={locate}>Share my location</button>
        <p role="status">{note}</p>
        {place && <><input type="hidden" name="lat" value={place.lat} /><input type="hidden" name="lng" value={place.lng} /></>}
      </fieldset>}
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className={heading}>{delivering ? 4 : 3}. Pay the shop by</legend>
        <label className="flex cursor-pointer gap-3 rounded-xl border border-brand/20 bg-paper p-4 font-semibold has-[:checked]:border-brand has-[:checked]:bg-cream has-[:checked]:ring-1 has-[:checked]:ring-brand"><input type="radio" name="payment" value="cash" defaultChecked />Cash</label>
        <label className="flex cursor-pointer gap-3 rounded-xl border border-brand/20 bg-paper p-4 font-semibold has-[:checked]:border-brand has-[:checked]:bg-cream has-[:checked]:ring-1 has-[:checked]:ring-brand"><input type="radio" name="payment" value="upi" />UPI</label>
      </fieldset>
      <label className="label">Note for the shop (optional)<input className="field" name="note" maxLength={300} /></label>
      <input type="hidden" name="total" value={total} />
      <div className="space-y-3 rounded-2xl bg-brand p-5 text-paper">
      <p className="flex items-baseline justify-between gap-3"><span>Total{delivering && `, including ${rupees(fee)} delivery`}</span><strong className="font-serif text-3xl tabular-nums">{rupees(total)}</strong></p>
      <p className="text-sm text-cream">You pay when you {delivering ? "receive the order" : "collect it"}. You can cancel until the shop accepts it.</p>
      {state.error && <p role="alert" className="rounded-lg bg-paper p-3 text-danger">{state.error}</p>}
      {delivering && !place && <p className="text-sm text-cream">Share your location to place a delivery order.</p>}
      <button className="w-full rounded-lg bg-cream px-5 py-3 font-bold text-brand disabled:opacity-60" disabled={pending || (delivering && !place)}>{pending ? "Placing order…" : "Place order"}</button>
      </div>
    </form>
  );
}
