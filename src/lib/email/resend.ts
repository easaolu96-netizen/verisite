import "server-only";

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.ALERT_FROM_EMAIL);
}

/** Sends one email through Resend's API. Plain fetch, so no extra library. */
export async function sendEmail(msg: { to: string; subject: string; text: string; html: string }): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM_EMAIL;
  if (!key || !from) throw new Error("Email is not configured. Set RESEND_API_KEY and ALERT_FROM_EMAIL in .env.local.");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend refused the email (${res.status}): ${body.slice(0, 200)}`);
  }
}
