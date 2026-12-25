"use client";
import { useActionState, useState, useTransition, type ChangeEvent } from "react";
import { uploadShopPhoto, type ProfileState } from "@/features/shops/profile-actions";

// Shrinks the photo in the browser, which also drops the camera's hidden GPS data.
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/jpeg", 0.8));
}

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
