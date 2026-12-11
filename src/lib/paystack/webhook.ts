/**
 * What each Paystack webhook event changes. Only called after the signature check passed.
 * Pure logic over a small store interface, so every rule here is unit-tested without a database.
 *
 * Rules that matter:
 * - Our own payments row (created before checkout) is the source of truth for what was bought
 *   and for how much. The event's metadata is never trusted to pick a scan or a user.
 * - A report unlocks only if Paystack charged at least the amount we asked for, in naira.
 * - Paystack retries webhooks, so every event is safe to process twice.
 */

export type PaidPlan = "pro";

export interface StoredPayment {
  type: "report" | "subscription";
  status: "pending" | "success" | "failed";
  amount: number;
  currency: string;
  scanId: string | null;
  userId: string | null;
  plan: PaidPlan | null;
}

export interface PaymentStore {
  getPayment(reference: string): Promise<StoredPayment | null>;
  markPayment(reference: string, status: "success" | "failed", paidAt: string | null): Promise<void>;
  unlockScan(scanId: string): Promise<void>;
  setUserPlan(userId: string, plan: PaidPlan, customerCode: string | null): Promise<void>;
  /** The account a Paystack customer belongs to: by saved customer code first, then by email. */
  findUserId(customerCode: string | null, email: string | null): Promise<string | null>;
  recordRenewal(p: { reference: string; userId: string; amount: number; currency: string; plan: PaidPlan; email: string; paidAt: string | null }): Promise<void>;
  saveSubscription(userId: string, s: { subscriptionCode: string; customerCode: string | null; plan: PaidPlan; renewsAt: string | null }): Promise<void>;
  /** Back to free, but only for the profile that holds this exact subscription. */
  endSubscription(subscriptionCode: string): Promise<void>;
}

/** Every Paystack plan code that grants each plan (Pro has one per currency). */
export type PlanCodes = Partial<Record<PaidPlan, string[]>>;

export interface PaystackEvent {
  event: string;
  data: Record<string, unknown>;
}

export type WebhookOutcome =
  | "report_unlocked"
  | "plan_started"
  | "plan_renewed"
  | "subscription_saved"
  | "subscription_ended"
  | "duplicate"
  | "amount_mismatch"
  | "plan_mismatch"
  | "unknown_payment"
  | "ignored";

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function planForCode(code: string | null, codes: PlanCodes): PaidPlan | null {
  if (!code) return null;
  return codes.pro?.includes(code) ? "pro" : null;
}

export async function handlePaystackEvent(ev: PaystackEvent, store: PaymentStore, codes: PlanCodes): Promise<WebhookOutcome> {
  const data = obj(ev.data);
  const customer = obj(data.customer);
  const customerCode = str(customer.customer_code);
  const email = str(customer.email);
  const planCode = str(obj(data.plan).plan_code);

  switch (ev.event) {
    case "charge.success": {
      const reference = str(data.reference);
      if (!reference || data.status !== "success") return "ignored";
      const amount = Number(data.amount);
      const currency = str(data.currency) ?? "";
      const paidAt = str(data.paid_at) ?? str(data.paidAt);

      const payment = await store.getPayment(reference);
      if (payment) {
        if (payment.status === "success") return "duplicate";

        if (payment.type === "report") {
          if (currency !== payment.currency || !Number.isFinite(amount) || amount < payment.amount) {
            await store.markPayment(reference, "failed", paidAt);
            return "amount_mismatch";
          }
          await store.markPayment(reference, "success", paidAt);
          if (payment.scanId) await store.unlockScan(payment.scanId);
          return "report_unlocked";
        }

        // Subscription: Paystack charges the plan's own price, so check the plan, not our placeholder amount.
        const charged = planForCode(planCode, codes);
        if (!payment.userId || !payment.plan || charged !== payment.plan) {
          await store.markPayment(reference, "failed", paidAt);
          return "plan_mismatch";
        }
        await store.markPayment(reference, "success", paidAt);
        await store.setUserPlan(payment.userId, payment.plan, customerCode);
        return "plan_started";
      }

      // Not started by us: a monthly renewal that Paystack charged on its own.
      const plan = planForCode(planCode, codes);
      if (!plan || !email) return "unknown_payment";
      const userId = await store.findUserId(customerCode, email);
      if (!userId) return "unknown_payment";
      await store.recordRenewal({ reference, userId, amount, currency, plan, email, paidAt });
      await store.setUserPlan(userId, plan, customerCode);
      return "plan_renewed";
    }

    case "subscription.create": {
      const subscriptionCode = str(data.subscription_code);
      const plan = planForCode(planCode, codes);
      if (!subscriptionCode || !plan) return "ignored";
      const userId = await store.findUserId(customerCode, email);
      if (!userId) return "unknown_payment";
      await store.saveSubscription(userId, { subscriptionCode, customerCode, plan, renewsAt: str(data.next_payment_date) });
      await store.setUserPlan(userId, plan, customerCode);
      return "subscription_saved";
    }

    case "subscription.disable": {
      const subscriptionCode = str(data.subscription_code);
      if (!subscriptionCode) return "ignored";
      await store.endSubscription(subscriptionCode);
      return "subscription_ended";
    }

    // subscription.not_renew means "cancelled, but paid until the end of the month".
    // Paystack sends subscription.disable when that month runs out, which is when the plan ends.
    default:
      return "ignored";
  }
}
