"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Browsers only allow sound after a tap, so the shopkeeper switches it on.
export function SoundAlert({ url, apiKey, shop }: { url: string; apiKey: string; shop: string }) {
  const [audio, setAudio] = useState<AudioContext>();
  useEffect(() => {
    if (!audio) return;
    const supabase = createClient(url, apiKey);
    const channel = supabase.channel(`alert:${shop}`).on("postgres_changes",
      { event: "INSERT", schema: "public", table: "orders", filter: `shop_id=eq.${shop}` },
      () => { beep(audio); navigator.vibrate?.([300, 150, 300]); });
    let gone = false;
    supabase.auth.getSession().then(() => { if (!gone) channel.subscribe(); });
    return () => { gone = true; supabase.removeChannel(channel); };
  }, [audio, url, apiKey, shop]);

  if (audio) return <p role="status">Sound alerts are on while this page is open.</p>;
  return <button className="button-quiet" onClick={() => { const context = new AudioContext(); beep(context); setAudio(context); }}>Turn on sound alerts</button>;
}

function beep(audio: AudioContext) {
  for (const delay of [0, 0.35, 0.7]) {
    const tone = audio.createOscillator();
    tone.frequency.value = 880;
    tone.connect(audio.destination);
    tone.start(audio.currentTime + delay);
    tone.stop(audio.currentTime + delay + 0.2);
  }
}
