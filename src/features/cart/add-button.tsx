"use client";
import Link from "next/link";
import { useActionState } from "react";
import { addToCart, type CartState } from "@/features/cart/actions";

export function AddButton({ listing, name }: { listing: string; name: string }) {
  const [state, action, pending] = useActionState<CartState, FormData>(addToCart, {});
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="listing" value={listing} />
      <button className="button" disabled={pending} aria-label={`Add ${name} to cart`}>{pending ? "Adding…" : "Add"}</button>
      {state.saved && <p role="status">Added. <Link className="underline" href="/cart">View cart</Link></p>}
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.otherShop && <button className="underline" name="replace" value="yes" disabled={pending}>Empty it and add this</button>}
    </form>
  );
}
