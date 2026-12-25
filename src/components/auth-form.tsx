"use client";
import { useActionState } from "react";
import Link from "next/link";
import { authenticate, type State } from "@/features/auth/actions";
import { signInWithGoogle } from "@/features/auth/google-actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<State, FormData>(authenticate.bind(null, mode), {});
  const title = mode === "login" ? "Log in" : "Create account";
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <form action={signInWithGoogle} className="flex flex-col">
        <button className="button">Continue with Google</button>
      </form>
      <p className="text-center">or use email</p>
      <form action={action} className="flex flex-col gap-4">
      <label className="label">Email<input className="field" name="email" type="email" autoComplete="email" required /></label>
      <label className="label">Password<input className="field" name="password" type="password" minLength={8} required
        autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
      <button className="button" disabled={pending}>{pending ? "Please wait…" : title}</button>
      {mode === "login" && <Link className="underline" href="/forgot-password">Forgot password?</Link>}
      <Link className="underline" href={mode === "login" ? "/signup" : "/login"}>
        {mode === "login" ? "New here? Create an account" : "Have an account? Log in"}
      </Link>
      </form>
    </div>
  );
}
