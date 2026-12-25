"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { State } from "@/features/auth/actions";
import { requestReset, updatePassword } from "@/features/auth/password-actions";

export function ForgotForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<State, FormData>(requestReset, {});
  return (
    <form action={action} className="mx-auto flex max-w-sm flex-col gap-4">
      <h1 className="text-3xl font-extrabold">Reset password</h1>
      {expired && <p role="alert" className="text-danger">That link did not work. Request a new one.</p>}
      <label className="label">Email<input className="field" name="email" type="email" autoComplete="email" required /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
      <button className="button" disabled={pending}>{pending ? "Please wait…" : "Send reset link"}</button>
      <Link className="underline" href="/login">Back to log in</Link>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState<State, FormData>(updatePassword, {});
  return (
    <form action={action} className="mx-auto flex max-w-sm flex-col gap-4">
      <h1 className="text-3xl font-extrabold">Choose a new password</h1>
      <label className="label">New password<input className="field" name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      <label className="label">Repeat it<input className="field" name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      <button className="button" disabled={pending}>{pending ? "Please wait…" : "Save password"}</button>
    </form>
  );
}
