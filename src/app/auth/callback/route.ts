import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const ok = code && !(await (await createClient()).auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? "/account" : "/login", url));
}
