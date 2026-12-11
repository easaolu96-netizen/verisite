import "server-only";
import { supabaseAdmin } from "../supabase/admin";
import type { PaymentStore, StoredPayment } from "./webhook";

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/** Supabase-backed store for the webhook. Service role: these writes bypass RLS on purpose. */
export const supabasePaymentStore: PaymentStore = {
  async getPayment(reference) {
    const { data, error } = await supabaseAdmin()
      .from("payments")
      .select("type, status, amount, currency, scan_id, user_id, plan")
      .eq("paystack_reference", reference)
      .maybeSingle();
    check(error, "Could not load payment");
    if (!data) return null;
    return {
      type: data.type,
      status: data.status,
      amount: data.amount,
      currency: data.currency,
      scanId: data.scan_id,
      userId: data.user_id,
      plan: data.plan,
    } as StoredPayment;
  },

  async markPayment(reference, status, paidAt) {
    const { data, error } = await supabaseAdmin()
      .from("payments")
      .update({ status, paid_at: status === "success" ? (paidAt ?? new Date().toISOString()) : null })
      .eq("paystack_reference", reference)
      .eq("status", "pending")
      .select("id");
    check(error, "Could not update payment");
    return (data?.length ?? 0) > 0;
  },

  async unlockScan(scanId) {
    const { error } = await supabaseAdmin().from("scans").update({ is_unlocked: true }).eq("id", scanId);
    check(error, "Could not unlock scan");
  },

  async completeProPayment(reference, days, paidAt) {
    const { data, error } = await supabaseAdmin().rpc("complete_pro_payment", { p_reference: reference, p_days: days, p_paid_at: paidAt });
    check(error, "Could not add Pro days");
    return data != null;
  },
};
