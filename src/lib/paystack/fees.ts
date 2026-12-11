/**
 * The customer pays Paystack's fee, so Verisite receives the full price.
 * Paystack takes its fee out of what was charged, so we charge a little more: the smallest
 * amount that still leaves the full price after the fee.
 *
 * Rates are Paystack Nigeria's published ones (paystack.com/pricing). If Paystack changes them,
 * change them here. A Nigerian customer paying with a foreign card pays Paystack a higher rate,
 * which we can't know before they pay; that small difference comes out of the price.
 *
 * Done here, not with Paystack's "pass fees to customer" setting, because that setting would
 * also change the prices of every other app on the same Paystack business.
 */

/** Local NGN payments: 1.5% + ₦100, the ₦100 waived under ₦2,500, the fee capped at ₦2,000. In kobo. */
const NGN = { rate: 0.015, flat: 10_000, flatWaivedBelow: 250_000, cap: 200_000 };
/** USD card payments. */
const USD_RATE = 0.039;

/** What Paystack takes from a charge of `gross` (kobo), local NGN. */
export function paystackFeeNgn(gross: number): number {
  const fee = gross * NGN.rate + (gross < NGN.flatWaivedBelow ? 0 : NGN.flat);
  return Math.min(fee, NGN.cap);
}

/**
 * The amount to charge so that `net` is left after Paystack's fee. Smallest unit in, smallest
 * unit out (kobo or cents). NGN is rounded up to a whole naira so the price looks clean.
 */
export function withPaystackFee(net: number, currency: "NGN" | "USD"): number {
  if (net <= 0) return 0;
  if (currency === "USD") return Math.ceil(net / (1 - USD_RATE));

  // Try without the ₦100 first (small amounts), then with it, then the capped fee.
  let gross = net / (1 - NGN.rate);
  if (gross >= NGN.flatWaivedBelow) gross = (net + NGN.flat) / (1 - NGN.rate);
  if (gross - net > NGN.cap) gross = net + NGN.cap;
  gross = Math.ceil(gross / 100) * 100;
  // Rounding can only add, but make sure the fee never eats into the price.
  while (gross - paystackFeeNgn(gross) < net) gross += 100;
  return gross;
}
