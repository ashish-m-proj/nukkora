"use client";
import { useActionState, useTransition, type FormEvent } from "react";
import { saveOrdering, type SettingsState } from "@/features/ordering/settings-actions";

type Props = {
  shop: {
    id: string; accepting_orders: boolean; delivery_enabled: boolean;
    delivery_fee: number; min_delivery_order: number; delivery_radius_km: number;
  };
};

export function SettingsForm({ shop }: Props) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveOrdering, {});
  const [, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Orders and delivery</h2>
      <input type="hidden" name="shop" value={shop.id} />
      <label className="flex items-center gap-2"><input type="checkbox" name="accepting" defaultChecked={shop.accepting_orders} />Take online orders (pickup is always offered)</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="delivery" defaultChecked={shop.delivery_enabled} />We deliver ourselves</label>
      <label className="label">Delivery fee (₹)<input className="field" name="fee" type="number" min="0" max="1000" step="0.01" defaultValue={shop.delivery_fee} required /></label>
      <label className="label">Minimum order for delivery (₹)<input className="field" name="minimum" type="number" min="0" max="10000" step="0.01" defaultValue={shop.min_delivery_order} required /></label>
      <label className="label">Deliver up to (km)<input className="field" name="radius" type="number" min="0.5" max="10" step="0.5" defaultValue={shop.delivery_radius_km} required /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.saved && <p role="status">Saved.</p>}
      <button className="button" disabled={pending}>{pending ? "Saving…" : "Save order settings"}</button>
    </form>
  );
}
