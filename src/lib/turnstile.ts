import "server-only";

/**
 * Cloudflare Turnstile: a bot check that is usually invisible to people. The browser widget
 * hands us a one-time token; only Cloudflare can say whether it is real, so we always ask it.
 * With no TURNSTILE_SECRET_KEY set (local testing), the check is skipped.
 */
export function turnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export const TURNSTILE_FAILED = "We couldn't confirm you're human. Wait a moment and try again.";

export async function verifyTurnstile(token: unknown, ip?: string): Promise<boolean> {
  if (!turnstileConfigured()) return true;
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;

  const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY as string, response: token });
  if (ip && ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[]; hostname?: string };
    // Cloudflare's reason (expired token, wrong secret, wrong hostname...) shows in the server logs.
    if (data.success !== true) console.warn("[turnstile] rejected", (data["error-codes"] ?? []).join(","), data.hostname ?? "");
    return data.success === true;
  } catch (err) {
    // Fail closed: if Cloudflare can't be reached we can't tell people from bots.
    console.error("[turnstile] verify failed", err);
    return false;
  }
}
