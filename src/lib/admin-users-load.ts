import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { mergeAdminUsers, type AdminUser, type ProfileRow, type ScanCountRow } from "./admin-users";

/** Up to 1,000 accounts in one go. Past that the page would need paging; fine for now. */
const MAX_USERS = 1000;

export async function loadAdminUsers(): Promise<AdminUser[]> {
  const db = supabaseAdmin();
  const [auth, profiles, counts] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: MAX_USERS }),
    db
      .from("profiles")
      .select("id, email, plan, pro_until, disabled, last_login_at, last_seen_at, last_ip, paystack_subscription_code")
      .limit(MAX_USERS),
    db.rpc("admin_user_scan_counts"),
  ]);
  if (auth.error) throw new Error(`Could not list accounts: ${auth.error.message}`);
  if (profiles.error) throw new Error(`Could not load profiles: ${profiles.error.message}`);
  if (counts.error) throw new Error(`Could not count scans: ${counts.error.message}`);
  return mergeAdminUsers(auth.data.users, (profiles.data ?? []) as ProfileRow[], (counts.data ?? []) as ScanCountRow[]);
}
