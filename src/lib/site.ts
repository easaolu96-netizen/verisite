// Shared site facts, so the footer, home page, reports and /about can't disagree.

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** Only shown in the footer and on /about (prompt.md), never on the WhatsApp buttons. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "webappdeveloper@kashdigit.com";

/** Digits only, country code first, as wa.me expects. */
export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2348139688707").replace(/\D/g, "");

/** What the scanner refuses to do. Shown on the home page and /about. */
export const SCANNER_NEVER = [
  "Log in, create accounts or submit forms",
  "Query or test your database",
  "Send attack payloads or try to break anything",
  "Store a full secret. Keys are shown as the first 6 and last 4 characters only",
];
