/** How long one Pro payment lasts until the owner sets it in /admin (settings.ts). Paying again adds the same again. */
export const DEFAULT_PRO_DAYS = 30;

/**
 * The plan an account really has right now. The hourly cleanup also moves expired accounts back
 * to free, but between runs the stored plan can still say "pro", so every check goes through this.
 */
export function activePlan(plan: string | null | undefined, proUntil: string | null | undefined, now: Date = new Date()): "free" | "pro" {
  if (plan !== "pro" || !proUntil) return "free";
  const until = new Date(proUntil).getTime();
  return Number.isFinite(until) && until > now.getTime() ? "pro" : "free";
}
