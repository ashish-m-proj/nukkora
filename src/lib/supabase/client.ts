import { createBrowserClient } from "@supabase/ssr";

// The publishable key is safe in the browser: row level security limits what it can read.
export const createClient = (url: string, key: string) => createBrowserClient(url, key);
