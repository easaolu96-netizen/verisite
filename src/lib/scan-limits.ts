/**
 * How many scans each kind of visitor gets. Plain constants (no server code) so pages can
 * quote the same numbers the limiter enforces.
 */
export const FREE_SCANS_PER_MONTH = 1;
export const PRO_SCANS_PER_HOUR = 15;

export type LimitWindow = "month" | "hour";

/** "anon" = not logged in. "admin" = the owner (ADMIN_EMAILS). */
export type ScanAccess = "anon" | "free" | "pro" | "admin";

export function scanLimitFor(access: ScanAccess): { limit: number; per: LimitWindow } | null {
  if (access === "admin") return null;
  if (access === "pro") return { limit: PRO_SCANS_PER_HOUR, per: "hour" };
  // Logged-out visitors and free accounts share the monthly allowance.
  return { limit: FREE_SCANS_PER_MONTH, per: "month" };
}

/** Start of the current UTC calendar month or hour: the window a scan counts against. */
export function windowStart(per: LimitWindow, now = new Date()): string {
  if (per === "month") return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

/** Seconds until the window resets, for the Retry-After header. */
export function secondsUntilReset(per: LimitWindow, now = new Date()): number {
  const next =
    per === "month"
      ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
      : new Date(windowStart("hour", now)).getTime() + 3_600_000;
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

export function limitReachedMessage(access: ScanAccess): string {
  if (access === "pro") return `You've used all ${PRO_SCANS_PER_HOUR} scans for this hour. Try again in a bit.`;
  return `You've used your free scan for this month. Go Pro for ${PRO_SCANS_PER_HOUR} scans an hour.`;
}
