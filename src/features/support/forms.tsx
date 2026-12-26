"use client";
import { useActionState, useTransition, type FormEvent } from "react";
import { closeTicket, openTicket, type TicketState } from "@/features/support/actions";

// Submitting this way keeps what was typed if something goes wrong.
function useKeptForm(serverAction: (state: TicketState, data: FormData) => Promise<TicketState>) {
  const [state, action, pending] = useActionState<TicketState, FormData>(serverAction, {});
  const [, startTransition] = useTransition();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }
  return { state, pending, submit };
}

export function ComplaintForm({ order }: { order: string }) {
  const { state, pending, submit } = useKeptForm(openTicket);
  return (
    <details>
      <summary className="cursor-pointer underline">Report a problem</summary>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="order" value={order} />
        <label className="label">What went wrong?<textarea className="field" name="message" minLength={10} maxLength={1000} required /></label>
        {state.error && <p role="alert" className="text-danger">{state.error}</p>}
        <button className="button" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
      </form>
    </details>
  );
}

export function ReplyForm({ ticket }: { ticket: string }) {
  const { state, pending, submit } = useKeptForm(closeTicket);
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input type="hidden" name="ticket" value={ticket} />
      <label className="label">Reply<textarea className="field" name="reply" minLength={3} maxLength={1000} required /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      <button className="button" disabled={pending}>{pending ? "Closing…" : "Reply and close"}</button>
    </form>
  );
}
