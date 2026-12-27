"use client";
import { useActionState, useTransition, type FormEvent } from "react";
import { addListing, type ListingState } from "@/features/catalogue/actions";
import { units } from "@/features/catalogue/units";
import { shrink } from "@/lib/shrink";

type Props = { shop: string; categories: { id: string; name: string }[]; category?: string; names: string[] };

export function AddForm({ shop, categories, category, names }: Props) {
  const [state, action, pending] = useActionState<ListingState, { form: HTMLFormElement; data: FormData }>(
    async (previous, { form, data }) => {
      const result = await addListing(previous, data);
      if (result.saved) form.reset(); // Keep what was typed only when something went wrong.
      return result;
    }, {});
  const [, startTransition] = useTransition();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("photo");
    if (file instanceof File && file.size) {
      // An unreadable file must not block adding the product.
      try { data.set("photo", await shrink(file), "product.jpg"); } catch { data.delete("photo"); }
    }
    startTransition(() => action({ form, data }));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h2 className="section-title">Add a product</h2>
      <input type="hidden" name="shop" value={shop} />
      <label className="label">Product name
        <input className="field" name="name" list="product-names" minLength={2} maxLength={100} required autoComplete="off" />
      </label>
      <datalist id="product-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <label className="label">Category<select className="field" name="category" defaultValue={category}>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <div className="grid grid-cols-2 gap-4">
        <label className="label">Size<input className="field" name="quantity" type="number" inputMode="decimal" min="0.001" step="0.001" defaultValue="1" required /></label>
        <label className="label">Unit<select className="field" name="unit">
          {units.map((u) => <option key={u} value={u}>{u}</option>)}
        </select></label>
      </div>
      <label className="label">Price (₹)<input className="field" name="price" type="number" inputMode="decimal" min="0.01" max="100000" step="0.01" required /></label>
      <label className="label">Photo (optional)<input className="field" name="photo" type="file" accept="image/*" /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.saved && <p role="status">Added.</p>}
      <button className="button" disabled={pending}>{pending ? "Adding…" : "Add product"}</button>
    </form>
  );
}
