"use client";
import { useActionState } from "react";
import { setQuantity, type CartState } from "@/features/cart/actions";

export function Quantity({ listing, quantity, available, compact }: { listing: string; quantity: number; available: boolean; compact?: boolean }) {
  const [state, action, pending] = useActionState<CartState, FormData>(setQuantity, {});
  const step = "h-11 w-11 text-xl font-bold text-brand hover:bg-cream disabled:opacity-60";
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="listing" value={listing} />
      <div className="flex items-center gap-4">
        {available && <div className="flex items-center overflow-hidden rounded-lg border border-brand/30 bg-paper">
          <button className={step} name="quantity" value={quantity - 1} disabled={pending} aria-label="One fewer">−</button>
          <span className="w-8 text-center font-bold tabular-nums">{quantity}</span>
          <button className={step} name="quantity" value={quantity + 1} disabled={pending} aria-label="One more">+</button>
        </div>}
        {!compact && <button className="py-2 text-sm font-semibold underline disabled:opacity-60" name="quantity" value="0" disabled={pending}>Remove</button>}
      </div>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
    </form>
  );
}
