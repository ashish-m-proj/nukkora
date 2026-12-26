"use client";
import { useState } from "react";
import { savePush } from "@/features/push/actions";

export function EnableAlerts({ publicKey }: { publicKey?: string }) {
  const [note, setNote] = useState("");
  if (!publicKey) return null;

  async function enable() {
    setNote("Turning on…");
    try {
      if (await Notification.requestPermission() !== "granted") return setNote("Allow notifications in your browser settings.");
      await navigator.serviceWorker.register("/sw.js");
      const worker = await navigator.serviceWorker.ready;
      const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      setNote(await savePush(subscription.endpoint) ? "Alerts are on for this device." : "Could not save. Try again.");
    } catch {
      setNote("This browser cannot show alerts. On iPhone, add Nukkora to the Home Screen first.");
    }
  }

  return (
    <div>
      <button type="button" className="underline" onClick={enable}>Turn on alerts on this device</button>
      <p role="status">{note}</p>
    </div>
  );
}
