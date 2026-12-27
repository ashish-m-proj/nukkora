"use client";
import { useActionState, useTransition, type FormEvent } from "react";
import { changeListing, type ListingState } from "@/features/catalogue/actions";

type Listing = {
  id: string; product_id: string; name: string; unit: string;
  unit_quantity: number; price: number; is_available: boolean;
  photo: string | null; stock: number | null;
};

export function ListingRow({ shop, listing, children }: { shop: string; listing: Listing; children?: React.ReactNode }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(changeListing, {});
  const [, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, button);
    if (data.get("intent") === "remove" && !window.confirm(`Remove ${listing.name}?`)) return;
    startTransition(() => action(data));
  }

  return (
    <li className="card min-w-0 p-4">
      <form onSubmit={submit} className="space-y-2">
        <input type="hidden" name="shop" value={shop} />
        <input type="hidden" name="listing" value={listing.id} />
        <input type="hidden" name="product" value={listing.product_id} />
        <input type="hidden" name="unit" value={listing.unit} />
        <input type="hidden" name="quantity" value={listing.unit_quantity} />
        <div className="flex gap-3">
          {listing.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={listing.photo} alt="" className="h-20 w-20 rounded-lg object-cover" />
          ) : <span className="grid h-20 w-20 place-items-center rounded-lg bg-cream text-center text-xs">No photo</span>}
          <div className="min-w-0">
            <p className="font-serif text-lg font-bold">{listing.name}</p>
            <p className="text-sm text-ink/60">{listing.unit_quantity} {listing.unit}</p>
            {listing.stock !== null && <p className={`text-sm font-bold ${listing.stock <= 5 ? "text-danger" : "text-leaf"}`}>{listing.stock} in stock{listing.stock <= 5 && ", running low"}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="label">Price (₹)<input className="field w-28" name="price" type="number" inputMode="decimal" min="0.01" max="100000" step="0.01" defaultValue={listing.price} required /></label>
          <label className="flex items-center gap-2 py-2"><input type="checkbox" name="available" defaultChecked={listing.is_available} />Available</label>
          <button className="button" name="intent" value="save" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          <button className="button-quiet" name="intent" value="remove" disabled={pending} formNoValidate>Remove</button>
        </div>
        {state.error && <p role="alert" className="text-danger">{state.error}</p>}
        {state.saved && <p role="status">Saved.</p>}
      </form>
      {children}
    </li>
  );
}
