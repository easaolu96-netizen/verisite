import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { safeNext } from "@/lib/auth-next";

/**
 * Refreshes the Supabase session cookie before pages render. Server components can't
 * write cookies, so without this an expired token would log people out mid-visit.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // A disabled account is logged out here and can't get back in (Supabase also bans it, see admin actions).
  if (user && !path.startsWith("/auth/")) {
    const { data: profile } = await supabase.from("profiles").select("disabled").eq("id", user.id).maybeSingle();
    if (profile?.disabled) {
      await supabase.auth.signOut();
      return redirectKeepingCookies("/login?error=disabled", request, response);
    }
  }
  // The navbar is static (no session read), so one "Log in" link serves everyone: logged-in people skip the form.
  if (user && (path === "/login" || path === "/signup")) {
    return redirectKeepingCookies(safeNext(request.nextUrl.searchParams.get("next")), request, response);
  }
  if (!user && path.startsWith("/dashboard")) return redirectKeepingCookies("/login", request, response);
  // Setting a new password needs the session the reset email's link created.
  if (!user && path === "/reset-password") return redirectKeepingCookies("/login?error=link", request, response);
  return response;
}

/** A redirect that still carries any refreshed session cookies set above. */
function redirectKeepingCookies(to: string, request: NextRequest, from: NextResponse) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Only pages that care about the session. The scanner API and static files skip this.
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/signup", "/reset-password", "/auth/:path*"],
};
