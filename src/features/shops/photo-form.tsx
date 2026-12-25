"use client";
import { useActionState, useState, useTransition, type ChangeEvent } from "react";
import { uploadShopPhoto, type ProfileState } from "@/features/shops/profile-actions";
import { shrink } from "@/lib/shrink";

export function PhotoForm({ shop }: { shop: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(uploadShopPhoto, {});
  const [, startTransition] = useTransition();
  const [problem, setProblem] = useState("");

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setProblem("");
    try {
      const data = new FormData();
      data.set("shop", shop);
      data.set("photo", await shrink(file), "shopfront.jpg");
      startTransition(() => action(data));
    } catch {
      setProblem("That file could not be read. Try a JPG or PNG photo.");
    }
    input.value = "";
  }

  return (
    <div className="space-y-2">
      <label className="label">Shopfront photo
        <input className="field" type="file" accept="image/*" onChange={choose} disabled={pending} />
      </label>
      <p role="status">{pending ? "Uploading…" : state.saved ? "Photo saved." : ""}</p>
      {(problem || state.error) && <p role="alert" className="text-danger">{problem || state.error}</p>}
    </div>
  );
}
