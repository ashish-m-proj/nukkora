"use client";
import { useActionState, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { changeStock, uploadListingPhoto, type ListingState } from "@/features/catalogue/actions";
import { shrink } from "@/lib/shrink";

type Props = { shop: string; listing: string; photo: string | null; stock: number | null };

export function ListingExtras({ shop, listing, photo, stock }: Props) {
  const [photoState, upload, uploading] = useActionState<ListingState, FormData>(uploadListingPhoto, {});
  const [stockState, change, saving] = useActionState<ListingState, FormData>(changeStock, {});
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
      data.set("listing", listing);
      data.set("photo", await shrink(file), "product.jpg");
      startTransition(() => upload(data));
    } catch {
      setProblem("That file could not be read. Try a JPG or PNG photo.");
    }
    input.value = "";
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => change(data));
    form.reset();
  }

  return (
    <details className="mt-2">
      <summary className="cursor-pointer underline">
        Photo and stock{stock === null ? "" : stock === 0 ? " · Sold out, hidden from customers" : ` · ${stock} in stock`}
      </summary>
      <div className="mt-3 space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="" className="h-32 w-32 rounded-lg object-cover" />}
        <label className="label">Product photo
          <input className="field" type="file" accept="image/*" onChange={choose} disabled={uploading} />
        </label>
        <p role="status">{uploading ? "Uploading…" : photoState.saved ? "Photo saved." : ""}</p>
        {(problem || photoState.error) && <p role="alert" className="text-danger">{problem || photoState.error}</p>}

        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="shop" value={shop} />
          <input type="hidden" name="listing" value={listing} />
          <label className="label">{stock === null ? "Start counting with" : "Quantity"}
            <input className="field" name="amount" type="number" inputMode="decimal" min="0" step="0.001" required />
          </label>
          <button className="button" name="intent" value="add" disabled={saving}>Add</button>
          {stock !== null && <>
            <button className="button" name="intent" value="take" disabled={saving}>Take away</button>
            <button className="button-quiet" name="intent" value="stop" disabled={saving} formNoValidate>Stop counting</button>
          </>}
        </form>
        {stockState.error && <p role="alert" className="text-danger">{stockState.error}</p>}
      </div>
    </details>
  );
}
