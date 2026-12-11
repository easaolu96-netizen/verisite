import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paystack signs every webhook: x-paystack-signature is the HMAC-SHA512 of the raw request
 * body, keyed with our secret key. Anything that doesn't match was not sent by Paystack.
 * Compare in constant time so the check doesn't leak how many characters matched.
 */
export function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
