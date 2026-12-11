import { WHATSAPP_NUMBER } from "./site";

/**
 * The "Fix this for me" link: a WhatsApp DM to the owner with the message already typed.
 * wa.me opens the app directly on phones and WhatsApp Web elsewhere.
 * Wording is fixed by prompt.md.
 */
export function whatsappFixUrl({
  siteUrl,
  reportUrl,
  checkTitle,
  number = WHATSAPP_NUMBER,
}: {
  siteUrl: string;
  reportUrl: string;
  /** Set when the button sits next to one check. */
  checkTitle?: string;
  number?: string;
}): string {
  const what = checkTitle ? `fix this issue: ${checkTitle}` : "fix the issues";
  const text = `Hi, I scanned ${siteUrl} on Verisite and I'd like you to ${what}. Report: ${reportUrl}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
