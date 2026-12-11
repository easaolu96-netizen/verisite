import "server-only";
import { supabaseAdmin } from "../supabase/admin";
import type { PaidPlan, PaymentStore, StoredPayment } from "./webhook";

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
    const { error } = await supabaseAdmin()
      .from("payments")
      .update({ status, paid_at: status === "success" ? (paidAt ?? new Date().toISOString()) : null })
      .eq("paystack_reference", reference)
      .neq("status", "success");
    check(error, "Could not update payment");
  },

  async unlockScan(scanId) {
    const { error } = await supabaseAdmin().from("scans").update({ is_unlocked: true }).eq("id", scanId);
    check(error, "Could not unlock scan");
  },

  async setUserPlan(userId, plan: PaidPlan, customerCode) {
    const { error } = await supabaseAdmin()
      .from("profiles")
      .update({ plan, ...(customerCode ? { paystack_customer_code: customerCode } : {}) })
      .eq("id", userId);
    check(error, "Could not set plan");
  },

  async findUserId(customerCode, email) {
    const db = supabaseAdmin();
    if (customerCode) {
      const { data, error } = await db.from("profiles").select("id").eq("paystack_customer_code", customerCode).maybeSingle();
      check(error, "Could not look up customer");
      if (data) return data.id as string;
    }
    if (email) {
      const { data, error } = await db.from("profiles").select("id").eq("email", email.toLowerCase()).limit(1).maybeSingle();
      check(error, "Could not look up customer");
      if (data) return data.id as string;
    }
    return null;
  },

  async recordRenewal(p) {
    const { error } = await supabaseAdmin()
      .from("payments")
      .upsert(
        {
          paystack_reference: p.reference,
          user_id: p.userId,
          amount: Number.isFinite(p.amount) ? p.amount : 0,
          currency: p.currency || "NGN",
          type: "subscription",
          plan: p.plan,
          email: p.email,
          status: "success",
          paid_at: p.paidAt ?? new Date().toISOString(),
        },
        { onConflict: "paystack_reference", ignoreDuplicates: true },
      );
    check(error, "Could not record renewal");
  },

  async saveSubscription(userId, s) {
    const { error } = await supabaseAdmin()
      .from("profiles")
      .update({
        paystack_subscription_code: s.subscriptionCode,
        plan_renews_at: s.renewsAt,
        ...(s.customerCode ? { paystack_customer_code: s.customerCode } : {}),
      })
      .eq("id", userId);
    check(error, "Could not save subscription");
  },

  async endSubscription(subscriptionCode) {
    const { error } = await supabaseAdmin()
      .from("profiles")
      .update({ plan: "free", paystack_subscription_code: null, plan_renews_at: null })
      .eq("paystack_subscription_code", subscriptionCode);
    check(error, "Could not end subscription");
  },
};
