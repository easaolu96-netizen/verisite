/**
 * What each Paystack webhook event changes. Only called after the signature check passed.
 * Pure logic over a small store interface, so every rule here is unit-tested without a database.
 *
 * Rules that matter:
 * - Our own payments row (created before checkout) is the source of truth for what was bought
 *   and for how much. The event's metadata is never trusted to pick a scan or a user.
 * - Something is granted only if Paystack charged at least the amount we asked for, in the same currency.
 * - Paystack retries webhooks, so every event is safe to process twice: a payment is granted
 *   only by the delivery that actually moved it from pending to success.
 * - Paystack also sends us payments made for other apps on the same business. Those have no
 *   payments row here, so they are ignored.
 */

export type PaidPlan = "pro";

export interface StoredPayment {
  /** "subscription" only exists on old rows from the monthly plan; nothing new is created with it. */
  type: "report" | "pro" | "subscription";
  status: "pending" | "success" | "failed";
  amount: number;
  currency: string;
  scanId: string | null;
  userId: string | null;
  plan: PaidPlan | null;
}

export interface PaymentStore {
  getPayment(reference: string): Promise<StoredPayment | null>;
  /** Only moves a pending payment. Returns true if this call changed it. */
  markPayment(reference: string, status: "success" | "failed", paidAt: string | null): Promise<boolean>;
  /** Safe to call twice: unlocking an unlocked report changes nothing. */
  unlockScan(scanId: string): Promise<void>;
  /**
   * Marks a pending Pro payment paid and adds the days to its account, both or neither.
   * Returns false when it was already done (a repeated webhook).
   */
  completeProPayment(reference: string, days: number, paidAt: string | null): Promise<boolean>;
}

export interface PaystackEvent {
  event: string;
  data: Record<string, unknown>;
}

export type WebhookOutcome = "report_unlocked" | "pro_extended" | "duplicate" | "amount_mismatch" | "unknown_payment" | "ignored";

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export async function handlePaystackEvent(ev: PaystackEvent, store: PaymentStore, proDays: number): Promise<WebhookOutcome> {
  if (ev.event !== "charge.success") return "ignored";

  const data = obj(ev.data);
  const reference = str(data.reference);
  if (!reference || data.status !== "success") return "ignored";
  const amount = Number(data.amount);
  const currency = str(data.currency) ?? "";
  const paidAt = str(data.paid_at) ?? str(data.paidAt);

  const payment = await store.getPayment(reference);
  if (!payment) return "unknown_payment";
  if (payment.status === "success") return "duplicate";
  // Old monthly-plan rows: nothing to grant any more.
  if (payment.type === "subscription") return "ignored";

  if (currency !== payment.currency || !Number.isFinite(amount) || amount < payment.amount) {
    await store.markPayment(reference, "failed", paidAt);
    return "amount_mismatch";
  }

  if (payment.type === "pro" && !payment.userId) {
    await store.markPayment(reference, "failed", paidAt);
    return "unknown_payment";
  }

  if (payment.type === "report") {
    // Unlock before marking paid: if marking fails, Paystack retries and the unlock just repeats.
    if (payment.scanId) await store.unlockScan(payment.scanId);
    await store.markPayment(reference, "success", paidAt);
    return "report_unlocked";
  }

  return (await store.completeProPayment(reference, proDays, paidAt)) ? "pro_extended" : "duplicate";
}
