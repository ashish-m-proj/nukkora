import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { connection } from "next/server";

export async function createClient() {
  await connection(); // run per request, never during prerender
  const store = await cookies();
  // keep the rest as it is
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Server Components cannot write cookies; proxy.ts refreshes them.
        try { list.forEach((c) => store.set(c.name, c.value, c.options)); } catch {}
      },
    },
  });
}
