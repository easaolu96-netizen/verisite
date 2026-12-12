"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cancelSubscription, paystackConfigured } from "@/lib/paystack/client";
import { PRO_BOUNDS, setProSettings } from "@/lib/settings";

export type AdminActionState = { error: string | null; done?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Supabase bans by duration. 100 years means "until the owner re-enables it". */
const BAN_FOREVER = "876000h";

/**
 * Every admin action re-checks that the caller is the owner. A server action is a public
 * endpoint, so hiding the buttons is not enough.
 */
async function loadTarget(userId: string) {
  const me = await getCurrentUser().catch(() => null);
  if (!me || !isAdmin(me.email)) return { error: "Only the owner can do this." } as const;
  if (!UUID_RE.test(userId)) return { error: "Unknown account." } as const;
  if (userId === me.id) return { error: "You can't change your own owner account here." } as const;

  const db = supabaseAdmin();
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error || !data.user) return { error: "That account no longer exists." } as const;
  if (isAdmin(data.user.email)) return { error: "Owner accounts can't be disabled or deleted here." } as const;
  return { db, email: data.user.email ?? "" } as const;
}

export async function setUserDisabled(userId: string, disabled: boolean): Promise<AdminActionState> {
  const target = await loadTarget(userId);
  if ("error" in target) return { error: target.error ?? null };
  const { db, email } = target;

  // Both: the ban stops new logins and session refreshes; the profile flag logs out a session that's still open.
  const ban = await db.auth.admin.updateUserById(userId, { ban_duration: disabled ? BAN_FOREVER : "none" });
  if (ban.error) return { error: `Supabase refused: ${ban.error.message}` };
  const { error } = await db.from("profiles").update({ disabled }).eq("id", userId);
  if (error) return { error: `Couldn't save: ${error.message}` };

  refresh();
  return { error: null, done: `${email} ${disabled ? "disabled" : "enabled"}.` };
}

export async function deleteUser(userId: string): Promise<AdminActionState> {
  const target = await loadTarget(userId);
  if ("error" in target) return { error: target.error ?? null };
  const { db, email } = target;

  // Stop any Pro subscription first, so a deleted account is never charged again.
  const { data: profile } = await db.from("profiles").select("paystack_subscription_code").eq("id", userId).maybeSingle();
  if (profile?.paystack_subscription_code) {
    if (!paystackConfigured()) return { error: "This account pays for Pro, and Paystack isn't set up here to cancel it. Cancel it in Paystack first." };
    try {
      await cancelSubscription(profile.paystack_subscription_code);
    } catch (err) {
      console.error("[admin] cancel subscription", err);
      return { error: "Couldn't cancel their Paystack subscription, so the account was kept. Cancel it in Paystack, then delete again." };
    }
  }

  // Removes the login, profile and watched sites. Their scans stay, unlinked, so shared report links keep working.
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) return { error: `Supabase refused: ${error.message}` };

  refresh();
  return { error: null, done: `${email} deleted.` };
}

/**
 * The owner sets the Pro plan: price (whole naira), how many days one payment lasts, scans a day.
 * New checkouts use the new price and days at once; payments already started keep theirs.
 * The scan limit changes for everyone on Pro straight away.
 */
export async function setProPlan(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const me = await getCurrentUser().catch(() => null);
  if (!me || !isAdmin(me.email)) return { error: "Only the owner can do this." };

  // Whole numbers only. "15,000" and "₦15000" are fine; anything else is refused, not guessed.
  const num = (name: string) => {
    const raw = String(formData.get(name) ?? "").replace(/[₦,\s]/g, "");
    return /^\d+$/.test(raw) ? Number(raw) : NaN;
  };
  const priceNaira = num("naira");
  const days = num("days");
  const scansPerDay = num("scans");
  const inRange = (v: number, b: { min: number; max: number }) => Number.isInteger(v) && v >= b.min && v <= b.max;
  const fmt = (v: number) => v.toLocaleString("en-NG");
  const { priceNaira: P, days: D, scansPerDay: S } = PRO_BOUNDS;
  if (!inRange(priceNaira, P)) return { error: `Price: a whole naira amount from ${fmt(P.min)} to ${fmt(P.max)}.` };
  if (!inRange(days, D)) return { error: `Days: a whole number from ${D.min} to ${D.max}.` };
  if (!inRange(scansPerDay, S)) return { error: `Scans a day: a whole number from ${S.min} to ${fmt(S.max)}.` };

  try {
    await setProSettings({ priceKobo: priceNaira * 100, days, scansPerDay });
  } catch (err) {
    console.error("[admin] set pro plan", err);
    return { error: "Couldn't save. Check that migrations 0010 and 0011 have been run in Supabase." };
  }
  refresh();
  return { error: null, done: `Saved: ₦${fmt(priceNaira)} for ${days} day${days === 1 ? "" : "s"}, ${fmt(scansPerDay)} scans a day.` };
}
