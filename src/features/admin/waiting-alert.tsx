"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Works while an admin page is open.
export function WaitingAlert({ url, apiKey }: { url: string; apiKey: string }) {
  const [waiting, setWaiting] = useState(0);
  const [audio, setAudio] = useState<AudioContext>();
  useEffect(() => {
    const supabase = createClient(url, apiKey);
    async function check() {
      const { data } = await supabase.rpc("admin_overview");
      const count = (data as { waiting_too_long?: number } | null)?.waiting_too_long ?? 0;
      setWaiting(count);
      if (count && audio) {
        const tone = audio.createOscillator();
        tone.frequency.value = 880;
        tone.connect(audio.destination);
        tone.start();
        tone.stop(audio.currentTime + 0.5);
      }
    }
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, [url, apiKey, audio]);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {waiting > 0 && <p role="alert" className="rounded-lg bg-marigold/30 p-3 font-bold"><Link href="/admin/orders" className="underline">{waiting} order(s) unanswered for over 15 minutes</Link></p>}
      {audio ? <span>Sound on while this page is open.</span> : <button className="button-quiet" onClick={() => setAudio(new AudioContext())}>Turn on waiting-order sound</button>}
    </div>
  );
}
