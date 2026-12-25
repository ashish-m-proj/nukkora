"use client";
import { useActionState } from "react";
import { setQuantity, type CartState } from "@/features/cart/actions";

export function Quantity({ listing, quantity, available }: { listing: string; quantity: number; available: boolean }) {
  const [state, action, pending] = useActionState<CartState, FormData>(setQuantity, {});
  const step = "rounded-lg border border-ink/30 bg-white px-4 py-2 font-bold disabled:opacity-60";
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="listing" value={listing} />
      <div className="flex items-center gap-3">
        {available && <>
          <button className={step} name="quantity" value={quantity - 1} disabled={pending} aria-label="One fewer">−</button>
          <span>{quantity}</span>
          <button className={step} name="quantity" value={quantity + 1} disabled={pending} aria-label="One more">+</button>
        </>}
        <button className="underline" name="quantity" value="0" disabled={pending}>Remove</button>
      </div>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
    </form>
  );
}
