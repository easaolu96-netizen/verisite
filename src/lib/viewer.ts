import "server-only";
import { activePlan } from "./pro";
import { getCurrentUser, type SessionUser } from "./auth";
import { supabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";
import { isAdmin } from "./admin";
import type { ScanAccess } from "./scan-limits";

export interface Viewer {
  user: SessionUser | null;
  plan: "free" | "pro";
  admin: boolean;
  disabled: boolean;
  /** What the scan limiter and the report page go by. */
  access: ScanAccess;
}

const ANON: Viewer = { user: null, plan: "free", admin: false, disabled: false, access: "anon" };

/**
 * Who is looking: logged out, free, Pro, or the owner. A disabled account counts as logged out.
 * If anything here fails, treat them as logged out rather than show an error page.
 */
export async function getViewer(): Promise<Viewer> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return ANON;
  try {
    const supabase = await supabaseServer();
    // RLS returns only the user's own row.
    const { data } = await supabase.from("profiles").select("plan, pro_until, disabled").eq("id", user.id).maybeSingle();
    if (data?.disabled) return { ...ANON, disabled: true };
    const admin = isAdmin(user.email);
    const plan = activePlan(data?.plan, data?.pro_until);
    return { user, plan, admin, disabled: false, access: admin ? "admin" : plan };
  } catch (err) {
    console.error("[viewer] profile read failed", err);
    return { user, plan: "free", admin: isAdmin(user.email), disabled: false, access: isAdmin(user.email) ? "admin" : "free" };
  }
}

/** Remember when and from where a logged-in user was last active (admin dashboard). Never fails the request. */
export async function recordActivity(userId: string, ip: string, opts: { login?: boolean } = {}): Promise<void> {
  const now = new Date().toISOString();
  try {
    await supabaseAdmin()
      .from("profiles")
      .update({ last_ip: ip === "unknown" ? null : ip, last_seen_at: now, ...(opts.login ? { last_login_at: now } : {}) })
      .eq("id", userId);
  } catch (err) {
    console.error("[viewer] activity not recorded", err);
  }
}
