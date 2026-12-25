"use client";
import { useActionState } from "react";
import { startEnrolment, verifyCode, type MfaState } from "@/features/auth/mfa-actions";

export function MfaForm({ factorId }: { factorId?: string }) {
  const [setup, start, starting] = useActionState<MfaState>(startEnrolment, {});
  const [result, verify, verifying] = useActionState<MfaState, FormData>(verifyCode, {});
  const id = factorId ?? setup.factorId;
  const error = result.error ?? setup.error;
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4">
      <h1 className="text-3xl font-extrabold">Two-factor login</h1>
      {!id && (<form action={start} className="flex flex-col gap-4">
        <p>Admin access needs an authenticator app, such as Google Authenticator.</p>
        <button className="button" disabled={starting}>{starting ? "Please wait…" : "Set up"}</button>
      </form>)}
      {setup.qr && !factorId && (<>
        <p>Scan this code with your authenticator app.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={200} height={200} className="bg-white p-2" />
        <p className="break-all">Or type this key: <code>{setup.secret}</code></p>
      </>)}
      {id && (<form action={verify} className="flex flex-col gap-4">
        <input type="hidden" name="factorId" value={id} />
        <label className="label">6-digit code<input className="field" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
        <button className="button" disabled={verifying}>{verifying ? "Checking…" : "Verify"}</button>
      </form>)}
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
