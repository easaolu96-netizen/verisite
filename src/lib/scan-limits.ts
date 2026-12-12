/**
 * How many scans each kind of visitor gets. No server code here, so pages can quote the same
 * numbers the limiter enforces. Pro's daily number is set by the owner in /admin
 * (settings.ts); DEFAULT_PRO_SCANS_PER_DAY is used until then.
 */
export const FREE_SCANS_PER_MONTH = 1;
export const DEFAULT_PRO_SCANS_PER_DAY = 50;

export type LimitWindow = "month" | "day" | "hour";

/** "anon" = not logged in. "admin" = the owner (ADMIN_EMAILS). */
export type ScanAccess = "anon" | "free" | "pro" | "admin";

export function scanLimitFor(access: ScanAccess, proScansPerDay = DEFAULT_PRO_SCANS_PER_DAY): { limit: number; per: LimitWindow } | null {
  if (access === "admin") return null;
  if (access === "pro") return { limit: proScansPerDay, per: "day" };
  // Free accounts (and anyone the server doesn't recognise) share the monthly allowance.
  return { limit: FREE_SCANS_PER_MONTH, per: "month" };
}

/** Start of the current UTC calendar month, day or hour: the window a scan counts against. */
export function windowStart(per: LimitWindow, now = new Date()): string {
  if (per === "month") return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  if (per === "day") return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

/** Seconds until the window resets, for the Retry-After header. */
export function secondsUntilReset(per: LimitWindow, now = new Date()): number {
  const next =
    per === "month"
      ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
      : per === "day"
        ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
        : new Date(windowStart("hour", now)).getTime() + 3_600_000;
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

export function limitReachedMessage(access: ScanAccess, proScansPerDay = DEFAULT_PRO_SCANS_PER_DAY): string {
  if (access === "pro") return `You've used all ${proScansPerDay} scans for today. They reset at midnight UTC.`;
  return `You've used your free scan for this month. Go Pro for ${proScansPerDay} scans a day.`;
}
