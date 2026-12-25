import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  // Only known destinations, so this cannot be used as an open redirect.
  const reset = url.searchParams.get("next") === "/reset-password";
  const ok = code && !(await (await createClient()).auth.exchangeCodeForSession(code)).error;
  const path = ok ? (reset ? "/reset-password" : "/account") : reset ? "/forgot-password?expired=1" : "/login";
  return NextResponse.redirect(new URL(path, url));
}
