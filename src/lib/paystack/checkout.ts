import "server-only";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../supabase/admin";
import { initializeTransaction } from "./client";
import type { PaidPlan } from "./webhook";
import type { Currency } from "./plans";

/** Our record of a checkout, for the "confirming your payment" message. Read-only: it never unlocks anything. */
export async function getPaymentStatus(reference: string): Promise<{ status: "pending" | "success" | "failed"; scanId: string | null; type: string } | null> {
  if (!/^vs_[rs]_[0-9a-f]{32}$/.test(reference)) return null;
  const { data, error } = await supabaseAdmin()
    .from("payments")
    .select("status, scan_id, type")
    .eq("paystack_reference", reference)
    .maybeSingle();
  if (error || !data) return null;
  return { status: data.status, scanId: data.scan_id, type: data.type };
}

/**
 * Saves our own record of what's being bought (and for how much) before sending the buyer to
 * Paystack. The webhook trusts this row, not anything that comes back from the browser.
 */
export async function createCheckout(input: {
  type: "report" | "subscription";
  email: string;
  /** Smallest unit of the currency: kobo for NGN, cents for USD. */
  amountKobo: number;
  currency?: Currency;
  callbackUrl: string;
  userId: string | null;
  scanId?: string;
  plan?: PaidPlan;
  planCode?: string;
}): Promise<string> {
  const reference = `vs_${input.type === "report" ? "r" : "s"}_${randomUUID().replace(/-/g, "")}`;

  const { error } = await supabaseAdmin().from("payments").insert({
    paystack_reference: reference,
    user_id: input.userId,
    scan_id: input.scanId ?? null,
    amount: input.amountKobo,
    currency: input.currency ?? "NGN",
    type: input.type,
    plan: input.plan ?? null,
    email: input.email,
    status: "pending",
  });
  if (error) throw new Error(`Could not start payment: ${error.message}`);

  return initializeTransaction({
    email: input.email,
    amountKobo: input.amountKobo,
    currency: input.currency ?? "NGN",
    reference,
    callbackUrl: input.callbackUrl,
    plan: input.planCode,
    metadata: {
      type: input.type,
      ...(input.scanId ? { scan_id: input.scanId } : {}),
      ...(input.plan ? { plan: input.plan } : {}),
    },
  });
}
