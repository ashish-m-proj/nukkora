"use client";
import { useActionState } from "react";
import { addStarter, type ListingState } from "@/features/catalogue/actions";

const lists: Record<string, [string, string, number][]> = {
  grocery: [["Atta", "kg", 5], ["Rice", "kg", 1], ["Toor dal", "kg", 1], ["Chana dal", "kg", 1], ["Sugar", "kg", 1], ["Salt", "kg", 1], ["Mustard oil", "litre", 1], ["Sattu", "gram", 500], ["Tea", "gram", 250], ["Milk", "ml", 500]],
  vegetables: [["Potato", "kg", 1], ["Onion", "kg", 1], ["Tomato", "kg", 1], ["Cauliflower", "piece", 1], ["Cabbage", "piece", 1], ["Brinjal", "kg", 1], ["Green chilli", "gram", 100], ["Ginger", "gram", 100], ["Garlic", "gram", 250], ["Spinach", "gram", 250]],
  fruits: [["Banana", "dozen", 1], ["Apple", "kg", 1], ["Orange", "kg", 1], ["Guava", "kg", 1], ["Papaya", "kg", 1], ["Grapes", "gram", 500], ["Pomegranate", "kg", 1], ["Lemon", "piece", 4]],
  stationery: [["Ball pen", "piece", 1], ["Pencil", "piece", 1], ["Notebook", "piece", 1], ["Eraser", "piece", 1], ["Sharpener", "piece", 1], ["Scale", "piece", 1], ["Glue stick", "piece", 1], ["A4 paper", "packet", 1]],
};

export function Starter({ shop, category, slug }: { shop: string; category: string; slug: string }) {
  const [state, action, pending] = useActionState<ListingState, FormData>(addStarter, {});
  return (
    <details className="card p-4">
      <summary className="cursor-pointer font-bold text-brand">Starter list: just enter your prices</summary>
      <form action={action} className="mt-3 max-w-xl space-y-2">
        <input type="hidden" name="shop" value={shop} /><input type="hidden" name="category" value={category} />
        {(lists[slug] ?? []).map(([name, unit, quantity]) => (
          <label key={name} className="flex items-center justify-between gap-3 text-sm">
            <span>{name}, {quantity} {unit}</span>
            <input type="hidden" name="item" value={`${name}|${unit}|${quantity}`} />
            <input className="field w-28" name="price" type="number" inputMode="decimal" min="0.01" max="100000" step="0.01" placeholder="₹" />
          </label>
        ))}
        <p className="text-sm text-ink/70">Leave the price empty for anything you do not sell.</p>
        {state.error && <p role="alert" className="text-danger">{state.error}</p>}
        {state.saved && <p role="status">Added.</p>}
        <button className="button" disabled={pending}>{pending ? "Adding…" : "Add priced items"}</button>
      </form>
    </details>
  );
}
