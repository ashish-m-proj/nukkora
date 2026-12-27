"use client";
import Link from "next/link";
import { useActionState } from "react";
import { addToCart, type CartState } from "@/features/cart/actions";
import { Quantity } from "@/features/cart/quantity";

export function AddButton({ listing, name, quantity = 0 }: { listing: string; name: string; quantity?: number }) {
  const [state, action, pending] = useActionState<CartState, FormData>(addToCart, {});
  if (quantity > 0) return <Quantity listing={listing} quantity={quantity} available compact />;
  return (
    <form action={action} className="flex flex-col gap-1 text-sm">
      <input type="hidden" name="listing" value={listing} />
      <button className="button w-full !py-2" disabled={pending} aria-label={`Add ${name} to cart`}>{pending ? "Adding…" : "Add"}</button>
      {state.saved && <p role="status">Added. <Link className="underline" href="/cart">View cart</Link></p>}
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.otherShop && <button className="button-quiet" name="replace" value="yes" disabled={pending}>Empty it and add this</button>}
    </form>
  );
}
