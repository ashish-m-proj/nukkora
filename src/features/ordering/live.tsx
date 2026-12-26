"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Reloads the page's data when a matching order changes.
export function Live({ url, apiKey, filter }: { url: string; apiKey: string; filter: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient(url, apiKey);
    const channel = supabase.channel(`orders:${filter}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter }, () => router.refresh());
    let gone = false;
    // The session must be loaded first, or the connection is treated as logged out.
    supabase.auth.getSession().then(() => { if (!gone) channel.subscribe(); });
    // A slow refresh covers dropped connections, common on mobile data.
    const timer = setInterval(() => router.refresh(), 30000);
    return () => { gone = true; clearInterval(timer); supabase.removeChannel(channel); };
  }, [url, apiKey, filter, router]);
  return null;
}
