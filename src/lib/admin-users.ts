import { activePlan } from "./pro";
import { isAdmin } from "./admin";

/** One row of the owner's users table. */
export interface AdminUser {
  id: string;
  email: string;
  plan: "free" | "pro";
  disabled: boolean;
  /** One of ADMIN_EMAILS: can't be disabled or deleted from the dashboard. */
  admin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  lastIp: string | null;
  scans: number;
  lastScanAt: string | null;
  /** Has a Paystack subscription that would keep charging. */
  subscribed: boolean;
}

export type UserFilter = "all" | "free" | "pro" | "disabled";

export interface AuthUserRow {
  id: string;
  email?: string | null;
  created_at: string;
  last_sign_in_at?: string | null;
}

export interface ProfileRow {
  id: string;
  email: string;
  plan: string;
  pro_until: string | null;
  disabled: boolean | null;
  last_login_at: string | null;
  last_seen_at: string | null;
  last_ip: string | null;
  paystack_subscription_code: string | null;
}

export interface ScanCountRow {
  user_id: string;
  scans: number | string;
  last_scan_at: string | null;
}

const latest = (a: string | null | undefined, b: string | null | undefined) =>
  !a ? (b ?? null) : !b ? a : new Date(a) > new Date(b) ? a : b;

/** Joins Supabase's account list with our profiles and scan counts. Pure, so it's unit-tested. */
export function mergeAdminUsers(authUsers: AuthUserRow[], profiles: ProfileRow[], counts: ScanCountRow[]): AdminUser[] {
  const byProfile = new Map(profiles.map((p) => [p.id, p]));
  const byCount = new Map(counts.map((c) => [c.user_id, c]));
  return authUsers
    .map((u) => {
      const p = byProfile.get(u.id);
      const c = byCount.get(u.id);
      const email = u.email || p?.email || "";
      return {
        id: u.id,
        email,
        plan: activePlan(p?.plan, p?.pro_until),
        disabled: Boolean(p?.disabled),
        admin: isAdmin(email),
        createdAt: u.created_at,
        lastLoginAt: latest(u.last_sign_in_at, p?.last_login_at),
        lastSeenAt: p?.last_seen_at ?? null,
        lastIp: p?.last_ip ?? null,
        scans: Number(c?.scans ?? 0),
        lastScanAt: c?.last_scan_at ?? null,
        subscribed: Boolean(p?.paystack_subscription_code),
      };
    })
    .sort((a, b) => new Date(b.lastLoginAt ?? b.createdAt).getTime() - new Date(a.lastLoginAt ?? a.createdAt).getTime());
}

export function filterUsers(users: AdminUser[], filter: UserFilter, query: string): AdminUser[] {
  const q = query.trim().toLowerCase();
  return users.filter((u) => {
    if (filter === "free" && (u.plan !== "free" || u.disabled)) return false;
    if (filter === "pro" && (u.plan !== "pro" || u.disabled)) return false;
    if (filter === "disabled" && !u.disabled) return false;
    return !q || u.email.toLowerCase().includes(q) || (u.lastIp ?? "").includes(q);
  });
}

export function countByFilter(users: AdminUser[]): Record<UserFilter, number> {
  return {
    all: users.length,
    free: users.filter((u) => u.plan === "free" && !u.disabled).length,
    pro: users.filter((u) => u.plan === "pro" && !u.disabled).length,
    disabled: users.filter((u) => u.disabled).length,
  };
}
