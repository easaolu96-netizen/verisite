import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNext } from "@/lib/auth-next";
import { clientIp } from "@/lib/rate-limit";
import { recordActivity } from "@/lib/viewer";

/**
 * Email confirmation, password reset and Google sign-in all land here with a one-time code.
 * Swap it for a session cookie, then go on (the dashboard, or the new-password page after a reset).
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  // Google (or the person) cancelled: Supabase passes the reason as ?error=...
  const failed = new URL(request.nextUrl.searchParams.get("error") ? "/login?error=google" : "/login?error=link", request.url);
  if (!code || !supabaseConfigured()) return NextResponse.redirect(failed);

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("[auth] code exchange failed", error.message);
    return NextResponse.redirect(failed);
  }
  // For the owner's admin dashboard: when and from which address this account last logged in.
  if (data.user) await recordActivity(data.user.id, clientIp(request.headers), { login: true });
  // Only one of a few fixed paths on our own site (see safeNext), never a URL from the query, so this can't be an open redirect.
  const response = NextResponse.redirect(new URL(safeNext(request.cookies.get(NEXT_COOKIE)?.value), request.url));
  response.cookies.delete({ name: NEXT_COOKIE, path: "/auth" });
  return response;
}
