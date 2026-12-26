"use client";
import { useActionState } from "react";
import { reorder } from "@/features/social/actions";

export function ReorderButton({ order }: { order: string }) {
  const [state, action, pending] = useActionState(reorder, {});
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="order" value={order} />
      <button className="button" disabled={pending}>{pending ? "Adding…" : "Order again"}</button>
      <p>This replaces what is in your cart.</p>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
    </form>
  );
}
