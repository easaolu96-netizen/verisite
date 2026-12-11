import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { verifyPaystackSignature } from "@/lib/paystack/signature";
import { handlePaystackEvent, type PaymentStore, type StoredPayment } from "@/lib/paystack/webhook";
import { paystackFeeNgn, withPaystackFee } from "@/lib/paystack/fees";
import { activePlan } from "@/lib/pro";
import { safeNext } from "@/lib/auth-next";

const SECRET = "sk_test_example";
const sign = (body: string, key = SECRET) => createHmac("sha512", key).update(body).digest("hex");

describe("verifyPaystackSignature", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "x" } });

  it("accepts Paystack's signature", () => {
    expect(verifyPaystackSignature(body, sign(body), SECRET)).toBe(true);
  });

  it.each([
    ["missing", null],
    ["empty", ""],
    ["signed with another key", sign(body, "sk_test_other")],
    ["for a different body", sign(body + " ")],
    ["truncated", sign(body).slice(0, 64)],
  ])("rejects a signature that is %s", (_name, sig) => {
    expect(verifyPaystackSignature(body, sig, SECRET)).toBe(false);
  });

  it("rejects everything when the secret isn't set", () => {
    expect(verifyPaystackSignature(body, sign(body, ""), "")).toBe(false);
  });
});

/** In-memory store that records what the webhook did. */
function memoryStore(payments: Record<string, StoredPayment> = {}) {
  const log: string[] = [];
  const proDays: Record<string, number> = {};
  const store: PaymentStore = {
    async getPayment(ref) {
      return payments[ref] ? { ...payments[ref] } : null;
    },
    async markPayment(ref, status) {
      if (!payments[ref] || payments[ref].status !== "pending") return false;
      payments[ref].status = status;
      log.push(`mark ${ref} ${status}`);
      return true;
    },
    async unlockScan(id) {
      log.push(`unlock ${id}`);
    },
    async completeProPayment(ref, days) {
      const p = payments[ref];
      if (!p || p.type !== "pro" || p.status !== "pending" || !p.userId) return false;
      p.status = "success";
      proDays[p.userId] = (proDays[p.userId] ?? 0) + days;
      log.push(`pro ${p.userId} +${days}`);
      return true;
    },
  };
  return { store, log, payments, proDays };
}

const reportPayment = (over: Partial<StoredPayment> = {}): StoredPayment => ({
  type: "report",
  status: "pending",
  amount: 517_800,
  currency: "NGN",
  scanId: "scan-1",
  userId: null,
  plan: null,
  ...over,
});

const proPayment = (over: Partial<StoredPayment> = {}): StoredPayment => ({
  type: "pro",
  status: "pending",
  amount: 1_533_000,
  currency: "NGN",
  scanId: null,
  userId: "u1",
  plan: "pro",
  ...over,
});

const charge = (data: Record<string, unknown>) => ({
  event: "charge.success",
  data: { status: "success", currency: "NGN", customer: { email: "owner@example.com", customer_code: "CUS_1" }, ...data },
});

describe("charge.success for a report", () => {
  let m: ReturnType<typeof memoryStore>;
  beforeEach(() => {
    m = memoryStore({ ref1: reportPayment() });
  });

  it("unlocks the scan from our own payment record, not the event's metadata", async () => {
    const out = await handlePaystackEvent(charge({ reference: "ref1", amount: 517_800, metadata: { scan_id: "scan-OTHER" } }), m.store, 30);
    expect(out).toBe("report_unlocked");
    expect(m.log).toEqual(["unlock scan-1", "mark ref1 success"]);
  });

  it("does nothing the second time Paystack sends the same event", async () => {
    await handlePaystackEvent(charge({ reference: "ref1", amount: 517_800 }), m.store, 30);
    expect(await handlePaystackEvent(charge({ reference: "ref1", amount: 517_800 }), m.store, 30)).toBe("duplicate");
  });

  it("keeps the report locked when less than the price plus fee was paid", async () => {
    expect(await handlePaystackEvent(charge({ reference: "ref1", amount: 500_000 }), m.store, 30)).toBe("amount_mismatch");
    expect(m.log).toEqual(["mark ref1 failed"]);
  });

  it("keeps the report locked when paid in another currency", async () => {
    expect(await handlePaystackEvent(charge({ reference: "ref1", amount: 517_800, currency: "USD" }), m.store, 30)).toBe("amount_mismatch");
  });

  it("ignores charges that didn't succeed", async () => {
    const ev = { event: "charge.success", data: { reference: "ref1", amount: 517_800, status: "failed", currency: "NGN" } };
    expect(await handlePaystackEvent(ev, m.store, 30)).toBe("ignored");
  });
});

describe("charge.success for Pro (30 days, one payment)", () => {
  it("adds 30 days to the account that started the checkout", async () => {
    const m = memoryStore({ p1: proPayment() });
    expect(await handlePaystackEvent(charge({ reference: "p1", amount: 1_533_000 }), m.store, 30)).toBe("pro_extended");
    expect(m.proDays.u1).toBe(30);
  });

  it("adds 30 more days when they pay again", async () => {
    const m = memoryStore({ p1: proPayment(), p2: proPayment() });
    await handlePaystackEvent(charge({ reference: "p1", amount: 1_533_000 }), m.store, 30);
    await handlePaystackEvent(charge({ reference: "p2", amount: 1_533_000 }), m.store, 30);
    expect(m.proDays.u1).toBe(60);
  });

  it("never adds days twice for one payment", async () => {
    const m = memoryStore({ p1: proPayment() });
    await handlePaystackEvent(charge({ reference: "p1", amount: 1_533_000 }), m.store, 30);
    expect(await handlePaystackEvent(charge({ reference: "p1", amount: 1_533_000 }), m.store, 30)).toBe("duplicate");
    expect(m.proDays.u1).toBe(30);
  });

  it("gives nothing when less than the price plus fee was paid", async () => {
    const m = memoryStore({ p1: proPayment() });
    expect(await handlePaystackEvent(charge({ reference: "p1", amount: 1_500_000 }), m.store, 30)).toBe("amount_mismatch");
    expect(m.proDays.u1).toBeUndefined();
  });

  it("ignores payments made for other apps on the same Paystack business", async () => {
    const m = memoryStore();
    expect(await handlePaystackEvent(charge({ reference: "rankwell_123", amount: 1_533_000 }), m.store, 30)).toBe("unknown_payment");
    expect(m.log).toEqual([]);
  });

  it("ignores subscription events and old subscription rows", async () => {
    const m = memoryStore({ old: proPayment({ type: "subscription" }) });
    expect(await handlePaystackEvent({ event: "subscription.disable", data: { subscription_code: "SUB_1" } }, m.store, 30)).toBe("ignored");
    expect(await handlePaystackEvent(charge({ reference: "old", amount: 1_533_000 }), m.store, 30)).toBe("ignored");
    expect(m.log).toEqual([]);
  });
});

describe("Paystack fee paid by the customer", () => {
  it.each([5_000_00, 15_000_00, 1_000_00, 2_400_00, 200_000_00])("leaves the full price after the fee (kobo %i)", (price) => {
    const gross = withPaystackFee(price, "NGN");
    expect(gross - paystackFeeNgn(gross)).toBeGreaterThanOrEqual(price);
    // ...and doesn't overcharge by more than a naira of rounding.
    expect(gross - 100 - paystackFeeNgn(gross - 100)).toBeLessThan(price);
  });

  it("charges ₦5,178 for a ₦5,000 report and ₦15,330 for ₦15,000 Pro", () => {
    expect(withPaystackFee(500_000, "NGN")).toBe(517_800);
    expect(withPaystackFee(1_500_000, "NGN")).toBe(1_533_000);
  });

  it("stops at Paystack's ₦2,000 fee cap", () => {
    expect(withPaystackFee(20_000_000, "NGN")).toBe(20_200_000);
  });
});

describe("Pro end date", () => {
  const now = new Date("2026-12-11T12:00:00Z");
  it("is Pro only until the end date", () => {
    expect(activePlan("pro", "2026-12-20T00:00:00Z", now)).toBe("pro");
    expect(activePlan("pro", "2026-12-10T00:00:00Z", now)).toBe("free");
    expect(activePlan("pro", null, now)).toBe("free");
    expect(activePlan("free", "2026-12-20T00:00:00Z", now)).toBe("free");
  });
});

describe("safeNext", () => {
  it.each([
    ["/pricing", "/pricing"],
    ["/dashboard", "/dashboard"],
    ["/", "/"],
    [null, "/dashboard"],
    ["https://evil.example", "/dashboard"],
    ["//evil.example", "/dashboard"],
    ["/pricing/../admin", "/dashboard"],
  ])("%s goes to %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});
