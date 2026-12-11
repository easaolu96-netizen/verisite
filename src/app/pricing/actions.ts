"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { getMyBilling } from "@/lib/dashboard";
import { paystackConfigured, subscriptionManageLink } from "@/lib/paystack/client";
import { createCheckout } from "@/lib/paystack/checkout";
import { PRO_CURRENCY, proPlanCode } from "@/lib/paystack/plans";
import { PRO_PRICE_USD } from "@/lib/plans";
import { SITE_URL } from "@/lib/site";

export type SubscribeState = { error: string | null };

// useActionState also passes the previous state; nothing here needs it.
export async function startSubscription(): Promise<SubscribeState> {
  // A plan belongs to an account, so log in first and come back here.
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login?next=/pricing");
  if (!user.email) return { error: "Your account has no email address, which Paystack needs for the receipt." };

  if (isAdmin(user.email)) return { error: "Your owner account already has everything Pro includes, free." };
  const planCode = proPlanCode();
  if (!paystackConfigured() || !planCode) return { error: "This plan can't be bought yet." };

  let checkoutUrl: string;
  try {
    const billing = await getMyBilling(user.id);
    if (billing.plan === "pro") return { error: "You're already on Pro. Manage it from your dashboard." };
    if (billing.subscriptionCode) {
      return { error: "You already have a subscription. Cancel it from your dashboard before switching plans." };
    }
    checkoutUrl = await createCheckout({
      type: "subscription",
      email: user.email,
      // Paystack charges the plan's own amount; this is what we expect it to be, in cents.
      amountKobo: PRO_PRICE_USD * 100,
      currency: PRO_CURRENCY,
      callbackUrl: `${SITE_URL}/dashboard`,
      userId: user.id,
      plan: "pro",
      planCode,
    });
  } catch (err) {
    console.error("[checkout] subscription", err);
    return { error: "We couldn't start the payment. Try again in a minute." };
  }
  redirect(checkoutUrl);
}

/** Sends a subscriber to Paystack's page for changing their card or cancelling. */
export async function openSubscriptionManager(): Promise<void> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login");
  let link: string | null = null;
  try {
    const { subscriptionCode } = await getMyBilling(user.id);
    if (subscriptionCode) link = await subscriptionManageLink(subscriptionCode);
  } catch (err) {
    console.error("[billing] manage link", err);
  }
  redirect(link ?? "/dashboard?billing=error");
}
