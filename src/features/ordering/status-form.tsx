"use client";
import { useActionState, useTransition, type FormEvent } from "react";
import { changeStatus, type StatusState } from "@/features/ordering/status-actions";

type Props = {
  order: string;
  next?: { status: string; label: string };
  stop?: { status: "rejected" | "cancelled"; label: string; reason: boolean };
};

export function StatusForm({ order, next, stop }: Props) {
  const [state, action, pending] = useActionState<StatusState, FormData>(changeStatus, {});
  const [, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    if (data.get("status") === stop?.status && !window.confirm(`${stop?.label}?`)) return;
    startTransition(() => action(data));
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input type="hidden" name="order" value={order} />
      {next && <button className="button w-full !py-4 text-lg" name="status" value={next.status} disabled={pending}>{next.label}</button>}
      {stop && (stop.reason ? <details>
        <summary className="cursor-pointer py-2 text-sm font-semibold underline">{stop.label}</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <input className="field min-w-0 flex-1" name="reason" maxLength={300} aria-label="Reason" placeholder="Reason for the customer" />
          <button className="button-quiet" name="status" value={stop.status} disabled={pending}>Confirm</button>
        </div>
      </details> : <button className="button-quiet" name="status" value={stop.status} disabled={pending}>{stop.label}</button>)}
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
    </form>
  );
}
