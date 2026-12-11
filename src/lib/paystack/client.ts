import "server-only";

const API = "https://api.paystack.co";

export function paystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export class PaystackError extends Error {}

async function call<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaystackError("Paystack is not configured. Set PAYSTACK_SECRET_KEY in .env.local.");
  const res = await fetch(`${API}${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status || json.data === undefined) {
    throw new PaystackError(`Paystack ${path} failed: ${json?.message ?? res.status}`);
  }
  return json.data;
}

/**
 * Starts a hosted checkout and returns the Paystack page to send the buyer to.
 * With `plan`, Paystack charges the plan's amount and creates the subscription itself.
 */
export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  currency: "NGN" | "USD";
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
  plan?: string;
}): Promise<string> {
  const data = await call<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: input.email,
      amount: String(input.amountKobo),
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
      ...(input.plan ? { plan: input.plan } : {}),
    },
  });
  // We redirect the buyer to this URL, so make sure it really is Paystack's checkout.
  const url = new URL(data.authorization_url);
  if (url.protocol !== "https:" || !(url.hostname === "paystack.com" || url.hostname.endsWith(".paystack.com"))) {
    throw new PaystackError(`Unexpected checkout URL from Paystack: ${url.hostname}`);
  }
  return url.href;
}

/**
 * Stops a subscription so Paystack doesn't charge again. Used before the owner deletes a
 * paying account. Paystack needs the subscription's email token, so look it up first.
 */
export async function cancelSubscription(subscriptionCode: string): Promise<void> {
  const sub = await call<{ email_token: string; status: string }>(`/subscription/${encodeURIComponent(subscriptionCode)}`, { method: "GET" });
  if (sub.status === "cancelled" || sub.status === "complete") return;
  await call<unknown>("/subscription/disable", { method: "POST", body: { code: subscriptionCode, token: sub.email_token } });
}

/** Paystack's own page where a subscriber can update their card or cancel. */
export async function subscriptionManageLink(subscriptionCode: string): Promise<string> {
  const data = await call<{ link: string }>(`/subscription/${encodeURIComponent(subscriptionCode)}/manage/link`, { method: "GET" });
  return data.link;
}
