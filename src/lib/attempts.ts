import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "./supabase/admin";
import { windowStart } from "./scan-limits";

/**
 * Per-hour caps on actions that cost something or can be abused: guessing passwords, sending
 * sign-up or reset emails, opening Paystack checkouts. Counted in the same rate_limits table as
 * scans, by IP and (for logins) by email, so neither switching networks nor switching accounts
 * gets around it. Emails are hashed before they're stored.
 *
 * If the count can't be read, the action is allowed: a database hiccup shouldn't lock every
 * user out, and Cloudflare's check plus Supabase's own limits still apply.
 */
export const LIMITS = {
  login: 20,
  "login-email": 10,
  signup: 5,
  reset: 5,
  checkout: 15,
} as const;
export type LimitedAction = keyof typeof LIMITS;

export const TOO_MANY = "Too many attempts. Wait an hour and try again.";

export function hashForKey(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex").slice(0, 32);
}

/** Counts one attempt. True when this one goes over the hourly cap. */
export async function overLimit(action: LimitedAction, who: string): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin().rpc("increment_rate_limit", {
      p_key: `hour:${action}:${who}`,
      p_window_start: windowStart("hour"),
    });
    if (error) throw new Error(error.message);
    return Number(data) > LIMITS[action];
  } catch (err) {
    console.error(`[attempts] ${action} count failed`, err);
    return false;
  }
}
