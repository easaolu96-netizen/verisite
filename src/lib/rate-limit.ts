import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { scanLimitFor, windowStart, type LimitWindow, type ScanAccess } from "./scan-limits";

export { FREE_SCANS_PER_MONTH, scanLimitFor, windowStart } from "./scan-limits";
export type { ScanAccess } from "./scan-limits";

export interface RateLimitResult {
  allowed: boolean;
  /** Null when there's no limit (the owner's account). */
  limit: number | null;
  used: number;
  per: LimitWindow | null;
}

/** Start of the current clock hour. Also used to cap click counting. */
export function currentWindowStart(now = new Date()): string {
  return windowStart("hour", now);
}

/**
 * Counts one scan against the visitor's limit (see scan-limits.ts).
 * The increment happens in one SQL statement (increment_rate_limit in migration 0001),
 * so two scans at the same moment can't both slip under the limit.
 */
export async function consumeScanQuota(opts: { ip: string; userId?: string | null; access: ScanAccess; proScansPerDay: number }): Promise<RateLimitResult> {
  const rule = scanLimitFor(opts.access, opts.proScansPerDay);
  if (!rule) return { allowed: true, limit: null, used: 0, per: null };

  // Pro is counted per account. The free allowance is counted per IP address as well as per
  // account, so logging out or making a second account doesn't buy another free scan.
  const keys =
    opts.access === "pro" && opts.userId
      ? [`user:${opts.userId}`]
      : [`ip:${opts.ip}`, ...(opts.userId ? [`user:${opts.userId}`] : [])];
  const start = windowStart(rule.per);
  const counts = await Promise.all(
    keys.map(async (who) => {
      const { data, error } = await supabaseAdmin().rpc("increment_rate_limit", { p_key: `${rule.per}:${who}`, p_window_start: start });
      if (error) throw new Error(`Rate limit check failed: ${error.message}`);
      return Number(data);
    }),
  );

  const used = Math.max(...counts);
  return { allowed: used <= rule.limit, limit: rule.limit, used, per: rule.per };
}

/**
 * Client IP. Netlify sets x-nf-client-connection-ip itself, so it can't be faked. Elsewhere,
 * only the LAST x-forwarded-for entry is trusted: it's added by the proxy right in front of us,
 * while earlier entries come from the visitor and can say anything.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return headers.get("x-nf-client-connection-ip") || headers.get("x-real-ip") || forwarded?.at(-1) || "unknown";
}
