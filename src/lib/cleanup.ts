import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { adminEmails } from "./admin";
import { FREE_REPORT_HOURS, KEPT_REPORT_DAYS } from "./retention";

export interface CleanupResult {
  freeDeleted: number;
  keptDeleted: number;
  rateLimitsDeleted: number;
}

/**
 * Deletes reports past their time, to keep the database inside Supabase's free plan.
 * Free reports go after FREE_REPORT_HOURS; Pro, owner and paid-for ones after KEPT_REPORT_DAYS.
 * The rules live in the cleanup_old_data SQL function (migration 0007).
 */
export async function runCleanup(): Promise<CleanupResult> {
  const { data, error } = await supabaseAdmin().rpc("cleanup_old_data", {
    p_free_hours: FREE_REPORT_HOURS,
    p_keep_days: KEPT_REPORT_DAYS,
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
