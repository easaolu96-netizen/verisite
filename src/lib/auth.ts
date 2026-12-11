import "server-only";
import { cookies } from "next/headers";
import { supabaseConfigured, supabaseServer } from "./supabase/server";

export interface SessionUser {
  id: string;
  email: string;
}

/** The logged-in user, or null. getUser() checks the token with Supabase instead of trusting the cookie. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  // Read the request before anything else. Otherwise, with Supabase unset at build time, Next would
  // prerender the "logged out" answer into a static page for everyone.
  await cookies();
  if (!supabaseConfigured()) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}
