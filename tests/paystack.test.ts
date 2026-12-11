import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { verifyPaystackSignature } from "@/lib/paystack/signature";
import { handlePaystackEvent, type PaidPlan, type PaymentStore, type StoredPayment } from "@/lib/paystack/webhook";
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
  const profiles: Record<string, { plan: string; customer: string | null; email: string; sub: string | null }> = {
    u1: { plan: "free", customer: null, email: "owner@example.com", sub: null },
  };
  const store: PaymentStore = {
    async getPayment(ref) {
      return payments[ref] ? { ...payments[ref] } : null;
    },
    async markPayment(ref, status) {
      payments[ref].status = status;
      log.push(`mark ${ref} ${status}`);
    },
    async unlockScan(id) {
      log.push(`unlock ${id}`);
    },
    async setUserPlan(userId, plan, customer) {
      profiles[userId].plan = plan;
      if (customer) profiles[userId].customer = customer;
      log.push(`plan ${userId} ${plan}`);
    },
    async findUserId(customer, email) {
      return (
        Object.keys(profiles).find((id) => customer && profiles[id].customer === customer) ??
        Object.keys(profiles).find((id) => email && profiles[id].email === email.toLowerCase()) ??
        null
      );
    },
    async recordRenewal(p) {
      log.push(`renewal ${p.reference} ${p.plan}`);
    },
    async saveSubscription(userId, s) {
      profiles[userId].sub = s.subscriptionCode;
      log.push(`sub ${userId} ${s.subscriptionCode}`);
    },
    async endSubscription(code) {
      for (const p of Object.values(profiles)) if (p.sub === code) Object.assign(p, { plan: "free", sub: null });
      log.push(`end ${code}`);
    },
  };
  return { store, log, profiles, payments };
}

// Pro is sold in naira and dollars: two Paystack plans that both mean "pro".
const CODES = { pro: ["PLN_pro", "PLN_pro_usd"] };

const reportPayment = (over: Partial<StoredPayment> = {}): StoredPayment => ({
  type: "report",
  status: "pending",
  amount: 500000,
  currency: "NGN",
  scanId: "scan-1",
  userId: null,
  plan: null,
  ...over,
});

const subPayment = (plan: PaidPlan = "pro"): StoredPayment => ({
  type: "subscription",
  status: "pending",
  amount: 1500000,
  currency: "NGN",
  scanId: null,
  userId: "u1",
  plan,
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

  it("unlocks the scan from our own payment record", async () => {
    // The metadata names another scan: it must be ignored.
    const out = await handlePaystackEvent(charge({ reference: "ref1", amount: 500000, metadata: { scan_id: "scan-OTHER" } }), m.store, CODES);
    expect(out).toBe("report_unlocked");
    expect(m.log).toEqual(["mark ref1 success", "unlock scan-1"]);
  });

  it("does nothing the second time Paystack sends the same event", async () => {
    await handlePaystackEvent(charge({ reference: "ref1", amount: 500000 }), m.store, CODES);
    const again = await handlePaystackEvent(charge({ reference: "ref1", amount: 500000 }), m.store, CODES);
    expect(again).toBe("duplicate");
    expect(m.log.filter((l) => l.startsWith("unlock"))).toHaveLength(1);
  });

  it("keeps the report locked when less than the price was paid", async () => {
    expect(await handlePaystackEvent(charge({ reference: "ref1", amount: 100 }), m.store, CODES)).toBe("amount_mismatch");
    expect(m.log).toEqual(["mark ref1 failed"]);
  });

  it("keeps the report locked when paid in another currency", async () => {
    const ev = charge({ reference: "ref1", amount: 500000, currency: "USD" });
    expect(await handlePaystackEvent(ev, m.store, CODES)).toBe("amount_mismatch");
    expect(m.log).not.toContain("unlock scan-1");
  });

  it("ignores charges that didn't succeed", async () => {
    const ev = charge({ reference: "ref1", amount: 500000, status: "failed" });
    expect(await handlePaystackEvent(ev, m.store, CODES)).toBe("ignored");
    expect(m.log).toEqual([]);
  });
});

describe("subscriptions", () => {
  it("starts the plan the account chose", async () => {
    const m = memoryStore({ s1: subPayment("pro") });
    const out = await handlePaystackEvent(charge({ reference: "s1", amount: 1500000, plan: { plan_code: "PLN_pro" } }), m.store, CODES);
    expect(out).toBe("plan_started");
    expect(m.profiles.u1.plan).toBe("pro");
    expect(m.profiles.u1.customer).toBe("CUS_1");
  });

  it("starts Pro when it was paid with the dollar plan", async () => {
    const m = memoryStore({ s1: subPayment("pro") });
    const out = await handlePaystackEvent(charge({ reference: "s1", amount: 1500, currency: "USD", plan: { plan_code: "PLN_pro_usd" } }), m.store, CODES);
    expect(out).toBe("plan_started");
    expect(m.profiles.u1.plan).toBe("pro");
  });

  it("refuses when Paystack charged a plan that isn't ours", async () => {
    const m = memoryStore({ s1: subPayment("pro") });
    const out = await handlePaystackEvent(charge({ reference: "s1", amount: 1500000, plan: { plan_code: "PLN_someone_else" } }), m.store, CODES);
    expect(out).toBe("plan_mismatch");
    expect(m.profiles.u1.plan).toBe("free");
  });

  it("records a monthly renewal Paystack charged on its own", async () => {
    const m = memoryStore();
    m.profiles.u1.customer = "CUS_1";
    const out = await handlePaystackEvent(charge({ reference: "auto_1", amount: 1500000, plan: { plan_code: "PLN_pro" } }), m.store, CODES);
    expect(out).toBe("plan_renewed");
    expect(m.log).toEqual(["renewal auto_1 pro", "plan u1 pro"]);
  });

  it("ignores a payment it didn't start that isn't for one of our plans", async () => {
    const m = memoryStore();
    expect(await handlePaystackEvent(charge({ reference: "x", amount: 1 }), m.store, CODES)).toBe("unknown_payment");
    expect(await handlePaystackEvent(charge({ reference: "y", amount: 1, plan: { plan_code: "PLN_someone_else" } }), m.store, CODES)).toBe(
      "unknown_payment",
    );
    expect(m.log).toEqual([]);
  });

  it("saves the subscription, then drops back to free when it is disabled", async () => {
    const m = memoryStore();
    const created = {
      event: "subscription.create",
      data: { subscription_code: "SUB_1", plan: { plan_code: "PLN_pro_usd" }, customer: { email: "OWNER@example.com", customer_code: "CUS_9" } },
    };
    expect(await handlePaystackEvent(created, m.store, CODES)).toBe("subscription_saved");
    expect(m.profiles.u1).toMatchObject({ plan: "pro", sub: "SUB_1" });

    // Cancelled but paid up: nothing changes until the month ends.
    expect(await handlePaystackEvent({ event: "subscription.not_renew", data: { subscription_code: "SUB_1" } }, m.store, CODES)).toBe("ignored");
    expect(m.profiles.u1.plan).toBe("pro");

    expect(await handlePaystackEvent({ event: "subscription.disable", data: { subscription_code: "SUB_1" } }, m.store, CODES)).toBe(
      "subscription_ended",
    );
    expect(m.profiles.u1).toMatchObject({ plan: "free", sub: null });
  });

  it("does nothing for plans that aren't configured", async () => {
    const m = memoryStore({ s1: subPayment("pro") });
    const out = await handlePaystackEvent(charge({ reference: "s1", amount: 1500000, plan: { plan_code: "PLN_pro" } }), m.store, {});
    expect(out).toBe("plan_mismatch");
    expect(m.profiles.u1.plan).toBe("free");
  });
});

describe("safeNext", () => {
  it.each([
    ["/pricing", "/pricing"],
    ["/dashboard", "/dashboard"],
    [null, "/dashboard"],
    ["https://evil.example", "/dashboard"],
    ["//evil.example", "/dashboard"],
    ["/pricing/../admin", "/dashboard"],
  ])("%s goes to %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});
