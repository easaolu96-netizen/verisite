/**
 * Domains whose owners asked not to be scanned (the promise on /about).
 * Set SCAN_OPT_OUT_DOMAINS in the env as a comma-separated list, e.g. "example.com, shop.example.org",
 * then restart or redeploy. A domain also covers all its subdomains.
 */

/** Cleans what a person types into the env var: "https://www.Example.com/" becomes "example.com". */
export function parseOptOutList(raw: string | undefined): string[] {
  if (!raw) return [];
  const out = new Set<string>();
  for (const part of raw.split(/[\s,]+/)) {
    const entry = part.trim();
    if (!entry) continue;
    let host: string;
    try {
      // Going through URL gives the same lowercase, punycode form the scanner compares against.
      host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(entry) ? entry : `http://${entry}`).hostname;
    } catch {
      continue;
    }
    host = host.replace(/\.$/, "").replace(/^www\./, "");
    if (host.includes(".")) out.add(host);
  }
  return [...out];
}

export function isOptedOut(hostname: string, list: string[]): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return list.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/** Read on every call, so a changed env var applies without touching code. */
export function optOutListFromEnv(): string[] {
  return parseOptOutList(process.env.SCAN_OPT_OUT_DOMAINS);
}

export const OPTED_OUT_MESSAGE = "The owner of this site has asked us not to scan it.";
