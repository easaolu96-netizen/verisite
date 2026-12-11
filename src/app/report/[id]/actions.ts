"use server";

import { redirect } from "next/navigation";
import { getScan } from "@/lib/scans";
import { getCurrentUser } from "@/lib/auth";
import { paystackConfigured } from "@/lib/paystack/client";
import { createCheckout } from "@/lib/paystack/checkout";
import { REPORT_PRICE_KOBO } from "@/lib/plans";
import { SITE_URL } from "@/lib/site";
import { headers } from "next/headers";
import { clientIp } from "@/lib/rate-limit";
import { TOO_MANY, overLimit } from "@/lib/attempts";

export type UnlockState = { error: string | null; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function startReportCheckout(scanId: string, _prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Enter the email for your Paystack receipt, for example you@gmail.com", email };

  if (!paystackConfigured()) {
    return {
      error:
        process.env.NODE_ENV === "development"
          ? "Dev only: Paystack is not configured. Set PAYSTACK_SECRET_KEY in .env.local."
          : "Payments are unavailable right now. Try again in a minute.",
      email,
    };
  }

  // Each try saves a payments row and calls Paystack, so a script can't open thousands.
  if (await overLimit("checkout", clientIp(await headers()))) return { error: TOO_MANY, email };

  // redirect() works by throwing, so both redirects stay outside the try block.
  let checkoutUrl: string;
  try {
    // The scan id comes from the page, so check it's a real report that still needs unlocking.
    const scan = await getScan(scanId);
    if (!scan) return { error: "This report doesn't exist anymore.", email };
    if (scan.isUnlocked) return { error: "This report is already unlocked. Reload the page to see it.", email };

    const user = await getCurrentUser().catch(() => null);
    checkoutUrl = await createCheckout({
      type: "report",
      email,
      priceKobo: REPORT_PRICE_KOBO,
      // Paystack adds ?reference=... when it sends the buyer back; the page shows "confirming" until the webhook lands.
      callbackUrl: `${SITE_URL}/report/${scan.id}`,
      userId: user?.id ?? null,
      scanId: scan.id,
    });
  } catch (err) {
    console.error("[checkout] report", err);
    return { error: "We couldn't start the payment. Try again in a minute.", email };
  }
  redirect(checkoutUrl);
}
