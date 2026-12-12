import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { adminEmails } from "./admin";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS } from "./retention";
import { getProSettings } from "./settings";

export interface CleanupResult {
  freeDeleted: number;
  keptDeleted: number;
  rateLimitsDeleted: number;
}

/**
 * Deletes reports past their time, to keep the database inside Supabase's free plan.
 * Free reports go after FREE_REPORT_HOURS. A Pro or owner account's own reports go after the
 * owner's Pro-days setting (/admin); a one-off paid report unlock, for anyone not currently
 * Pro or the owner, after the fixed KEPT_REPORT_DAYS. The rules live in the cleanup_old_data
 * SQL function (migration 0012).
 */
export async function runCleanup(): Promise<CleanupResult> {
  const { days: proDays } = await getProSettings();
  const { data, error } = await supabaseAdmin().rpc("cleanup_old_data", {
    p_free_hours: FREE_REPORT_HOURS,
    p_keep_days: KEPT_REPORT_DAYS,
    p_pro_days: proDays,
    p_owner_emails: adminEmails(),
  });
  if (error) throw new Error(`Cleanup failed: ${error.message}`);
  const row = (Array.isArray(data) ? data[0] : data) as { free_deleted: number; kept_deleted: number; rate_limits_deleted: number } | undefined;
  return {
    freeDeleted: row?.free_deleted ?? 0,
    keptDeleted: row?.kept_deleted ?? 0,
    rateLimitsDeleted: row?.rate_limits_deleted ?? 0,
  };
}
