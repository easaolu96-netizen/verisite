"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { paystackConfigured } from "@/lib/paystack/client";
import { createCheckout } from "@/lib/paystack/checkout";
import { getProPriceKobo } from "@/lib/settings";
import { SITE_URL } from "@/lib/site";
import { TOO_MANY, overLimit } from "@/lib/attempts";

export type BuyProState = { error: string | null };

/**
 * One payment for 30 days of Pro. Buying again while Pro is still on adds 30 more days, so
 * there's nothing to block: no subscription, nothing renews by itself.
 */
export async function buyPro(): Promise<BuyProState> {
  // Pro belongs to an account, so log in first and come back here.
  const user = await getCurrentUser().catch(() => null);
  if (!user) redirect("/login?next=/pricing");
  if (!user.email) return { error: "Your account has no email address, which Paystack needs for the receipt." };

  if (isAdmin(user.email)) return { error: "Your owner account already has everything Pro includes, free." };
  if (!paystackConfigured()) return { error: "Pro can't be bought yet." };

  // Each try saves a payments row and calls Paystack, so cap how many one account can open.
  if (await overLimit("checkout", `user:${user.id}`)) return { error: TOO_MANY };

  // redirect() works by throwing, so it stays outside the try block.
  let checkoutUrl: string;
  try {
    checkoutUrl = await createCheckout({
      type: "pro",
      email: user.email,
      // The owner can change the price in /admin; read it now, at the moment of buying.
      priceKobo: await getProPriceKobo(),
      callbackUrl: `${SITE_URL}/dashboard`,
      userId: user.id,
    });
  } catch (err) {
    console.error("[checkout] pro", err);
    return { error: "We couldn't start the payment. Try again in a minute." };
  }
  redirect(checkoutUrl);
}
