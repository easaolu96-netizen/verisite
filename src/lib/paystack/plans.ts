/** Pro is one Paystack plan, billed in US dollars ($15 a month). Paystack charges it by card. */
export type Currency = "NGN" | "USD";
export const PRO_CURRENCY: Currency = "USD";

/** The Paystack plan code for Pro, or undefined while it isn't set up (its button stays off). */
export function proPlanCode(): string | undefined {
  return process.env.PAYSTACK_PLAN_PRO?.trim() || undefined;
}

/** Every plan code that means "Pro", for the webhook. */
export function planCodes() {
  const code = proPlanCode();
  return { pro: code ? [code] : [] };
}