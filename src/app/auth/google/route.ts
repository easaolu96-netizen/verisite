import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";

/**
 * GET /auth/google: asks Supabase for Google's sign-in page and sends the visitor there.
 * Google sends them back to /auth/callback, which logs them in like any other link.
 */
export async function GET(request: NextRequest) {
  const failed = new URL("/login?error=google", request.url);
  if (!supabaseConfigured()) return NextResponse.redirect(failed);

  // Our own configured address, never the Host header, so the return trip can't be pointed elsewhere.
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${site}/auth/callback`, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("[auth] google start failed", error?.message);
    return NextResponse.redirect(failed);
  }
  // Only ever Supabase's own auth endpoint.
  const target = new URL(data.url);
  if (target.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL as string).origin) return NextResponse.redirect(failed);
  return NextResponse.redirect(target);
}
