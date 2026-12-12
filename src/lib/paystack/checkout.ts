import "server-only";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../supabase/admin";
import { initializeTransaction } from "./client";
import { withPaystackFee } from "./fees";

/** Our record of a checkout, for the "confirming your payment" message. Read-only: it never unlocks anything. */
export async function getPaymentStatus(reference: string): Promise<{ status: "pending" | "success" | "failed"; scanId: string | null; type: string } | null> {
  if (!/^vs_[rsp]_[0-9a-f]{32}$/.test(reference)) return null;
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
 * The buyer pays Paystack's fee: the amount charged and saved is the price plus that fee.
 */
export async function createCheckout(input: {
  type: "report" | "pro";
  email: string;
  /** What Verisite should receive, in kobo. */
  priceKobo: number;
  callbackUrl: string;
  userId: string | null;
  scanId?: string;
  /** Pro only: the days this payment buys, saved so a later change in /admin can't alter it. */
  proDays?: number;
}): Promise<string> {
  const reference = `vs_${input.type === "report" ? "r" : "p"}_${randomUUID().replace(/-/g, "")}`;
  const amount = withPaystackFee(input.priceKobo, "NGN");

  const { error } = await supabaseAdmin().from("payments").insert({
    paystack_reference: reference,
    user_id: input.userId,
    scan_id: input.scanId ?? null,
    amount,
    currency: "NGN",
    type: input.type,
    plan: input.type === "pro" ? "pro" : null,
    pro_days: input.type === "pro" ? (input.proDays ?? null) : null,
    email: input.email,
    status: "pending",
  });
  if (error) throw new Error(`Could not start payment: ${error.message}`);

  return initializeTransaction({
    email: input.email,
    amountKobo: amount,
    currency: "NGN",
    reference,
    callbackUrl: input.callbackUrl,
    metadata: { type: input.type, ...(input.scanId ? { scan_id: input.scanId } : {}) },
  });
}
