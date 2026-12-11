"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cancelSubscription, paystackConfigured } from "@/lib/paystack/client";
import { PRO_PRICE_MAX_NAIRA, PRO_PRICE_MIN_NAIRA, setProPriceKobo } from "@/lib/settings";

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

/** The owner sets Pro's price, in whole naira. New checkouts use it at once; payments already started keep theirs. */
export async function setProPrice(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const me = await getCurrentUser().catch(() => null);
  if (!me || !isAdmin(me.email)) return { error: "Only the owner can do this." };

  const raw = String(formData.get("naira") ?? "").replace(/[₦,\s]/g, "");
  const naira = Number(raw);
  if (!/^\d+$/.test(raw) || naira < PRO_PRICE_MIN_NAIRA || naira > PRO_PRICE_MAX_NAIRA) {
    return { error: `Enter a whole naira amount from ${PRO_PRICE_MIN_NAIRA.toLocaleString("en-NG")} to ${PRO_PRICE_MAX_NAIRA.toLocaleString("en-NG")}.` };
  }
  try {
    await setProPriceKobo(naira * 100);
  } catch (err) {
    console.error("[admin] set pro price", err);
    return { error: "Couldn't save the price. Check that migration 0010 has been run in Supabase." };
  }
  refresh();
  return { error: null, done: `Pro is now ₦${naira.toLocaleString("en-NG")}.` };
}
