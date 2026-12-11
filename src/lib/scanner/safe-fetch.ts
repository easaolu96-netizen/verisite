import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import zlib from "node:zlib";
import { isIP, type LookupFunction } from "node:net";
import type { Readable } from "node:stream";
import { isBlockedIp } from "./ip";
import { OPTED_OUT_MESSAGE, isOptedOut, optOutListFromEnv } from "./opt-out";
import type { FetchedResponse } from "./types";

export const REQUEST_TIMEOUT_MS = 10_000;
export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
export const MAX_REDIRECTS = 5;

/** The URL is not allowed (wrong scheme, private address, etc). Shown to the user as-is. */
export class ScanBlockedError extends Error {}
/** We tried but couldn't load it (DNS, timeout, TLS, too many redirects). Shown to the user as-is. */
export class FetchFailedError extends Error {}

export function scannerUserAgent(): string {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://verisite.example").replace(/\/+$/, "");
  return `Verisite-Scanner/1.0 (+${site}/about)`;
}

/**
 * Turns whatever the user pasted into a URL we're willing to scan.
 * "myapp.lovable.app" becomes "https://myapp.lovable.app/".
 */
const ALLOWED_PORTS = new Set(["80", "443", "8080", "8443"]);

export function normalizeScanUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw new ScanBlockedError("Paste a link to scan.");
  // "example.com:8080" has a colon but no scheme, so only treat "x://" or known
  // scheme-only forms (javascript:, data:, file:...) as already having one.
  const hasScheme =
    /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /^(javascript|data|file|mailto|vbscript|blob|about):/i.test(trimmed);
  const withScheme = hasScheme ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new ScanBlockedError("That doesn't look like a valid link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ScanBlockedError("Only http and https links can be scanned.");
  }
  // Websites only. Any other port would let the scanner be used to probe other services
  // (SSH, databases, mail) on someone else's server.
  if (url.port && !ALLOWED_PORTS.has(url.port)) {
    throw new ScanBlockedError("Only websites on the usual ports can be scanned (80, 443, 8080 or 8443).");
  }
  if (url.username || url.password) {
    throw new ScanBlockedError("Links with a username or password in them can't be scanned.");
  }
  if (!url.hostname.includes(".") && !isIP(url.hostname.replace(/^\[|\]$/g, ""))) {
    throw new ScanBlockedError("That doesn't look like a public website address.");
  }
  // Checked here too, not only in safeFetch, so an opted-out site is refused before it uses up the person's hourly scans.
  if (isOptedOut(url.hostname, optOutListFromEnv())) throw new ScanBlockedError(OPTED_OUT_MESSAGE);
  url.hash = "";
  return url;
}

export type LookupAll = (hostname: string) => Promise<string[]>;

const defaultLookupAll: LookupAll = async (hostname) => {
  const results = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  return results.map((r) => r.address);
};

const BLOCKED_MESSAGE = "That address points to a private or internal network, so we won't scan it.";

/** Throws ScanBlockedError if the hostname is, or resolves to, a non-public address. */
export async function assertPublicHost(hostname: string, lookupAll: LookupAll = defaultLookupAll): Promise<void> {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();

  if (isIP(host)) {
    if (isBlockedIp(host)) throw new ScanBlockedError(BLOCKED_MESSAGE);
    return;
  }
  if (host === "localhost" || /\.(localhost|local|internal|home\.arpa)$/.test(host)) {
    throw new ScanBlockedError(BLOCKED_MESSAGE);
  }

  let addresses: string[];
  try {
    addresses = await lookupAll(host);
  } catch {
    throw new FetchFailedError(`We couldn't find the domain ${host}. Check the spelling.`);
  }
  if (addresses.length === 0) {
    throw new FetchFailedError(`We couldn't find the domain ${host}. Check the spelling.`);
  }
  // Every address must be public. A domain with one public and one private record is
  // a classic trick to reach internal services.
  if (addresses.some(isBlockedIp)) throw new ScanBlockedError(BLOCKED_MESSAGE);
}

/**
 * DNS lookup used for the actual socket connection. We check the addresses again here,
 * because a hostname can resolve to a public IP during the pre-check and a private one a
 * moment later (DNS rebinding).
 */
const guardedLookup = ((hostname: string, options: dns.LookupOptions, callback: (...args: unknown[]) => void) => {
  dns.lookup(hostname, { ...options, all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses as unknown as dns.LookupAddress[];
    if (list.length === 0 || list.some((a) => isBlockedIp(a.address))) {
      return callback(new ScanBlockedError(BLOCKED_MESSAGE));
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}) as unknown as LookupFunction;

export interface RawResponse {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
  truncated: boolean;
}

export interface RequestOptions {
  timeoutMs: number;
  maxBytes: number;
}

export type RequestOnce = (url: URL, options: RequestOptions) => Promise<RawResponse>;

/** One GET request, no redirect following. Enforces timeout and size cap. */
export const nodeRequestOnce: RequestOnce = (url, { timeoutMs, maxBytes }) =>
  new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const req = client.request(
      url,
      {
        method: "GET",
        lookup: guardedLookup,
        headers: {
          "User-Agent": scannerUserAgent(),
          Accept: "text/html,application/xhtml+xml,application/javascript,text/plain,*/*;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(res.headers)) {
          if (value === undefined) continue;
          headers[key.toLowerCase()] = Array.isArray(value) ? value.join(", ") : value;
        }

        let stream: Readable = res;
        const encoding = (headers["content-encoding"] || "").toLowerCase();
        if (encoding.includes("br")) stream = res.pipe(zlib.createBrotliDecompress());
        else if (encoding.includes("gzip")) stream = res.pipe(zlib.createGunzip());
        else if (encoding.includes("deflate")) stream = res.pipe(zlib.createInflate());

        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;

        stream.on("data", (chunk: Buffer) => {
          if (truncated) return;
          const room = maxBytes - size;
          if (chunk.length >= room) {
            // Cap is measured after decompression, which also protects against zip bombs.
            chunks.push(chunk.subarray(0, room));
            size = maxBytes;
            truncated = true;
            req.destroy();
            finish(() => resolve({ status: res.statusCode || 0, headers, body: Buffer.concat(chunks), truncated }));
            return;
          }
          chunks.push(chunk);
          size += chunk.length;
        });
        stream.on("end", () =>
          finish(() => resolve({ status: res.statusCode || 0, headers, body: Buffer.concat(chunks), truncated })),
        );
        stream.on("error", (err) => finish(() => reject(toFetchError(err))));
      },
    );

    const timer = setTimeout(() => {
      req.destroy();
      finish(() => reject(new FetchFailedError(`${url.host} took longer than ${timeoutMs / 1000} seconds to respond.`)));
    }, timeoutMs);

    req.on("error", (err) => finish(() => reject(toFetchError(err))));
    req.end();
  });

function toFetchError(err: unknown): Error {
  if (err instanceof ScanBlockedError || err instanceof FetchFailedError) return err;
  const code = (err as NodeJS.ErrnoException)?.code || "";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return new FetchFailedError("We couldn't find that domain.");
  if (code === "ECONNREFUSED") return new FetchFailedError("The server refused the connection.");
  if (code === "ECONNRESET") return new FetchFailedError("The server closed the connection.");
  if (code.startsWith("CERT_") || code.includes("SELF_SIGNED") || code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE") {
    return new FetchFailedError("The site's HTTPS certificate isn't valid, so browsers will show a warning.");
  }
  return new FetchFailedError("We couldn't load that page.");
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
}

export interface SafeFetchDeps {
  lookupAll?: LookupAll;
  requestOnce?: RequestOnce;
  /** For tests. Defaults to SCAN_OPT_OUT_DOMAINS. */
  optOutList?: string[];
}

/**
 * GET a public URL with every scanner safety rule applied:
 * http/https only, public IPs only (checked again on every redirect hop),
 * at most 5 redirects, 10 s timeout and 5 MB cap per request.
 */
export async function safeFetch(
  input: string | URL,
  options: SafeFetchOptions = {},
  deps: SafeFetchDeps = {},
): Promise<FetchedResponse> {
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const maxBytes = Math.min(options.maxBytes ?? MAX_RESPONSE_BYTES, MAX_RESPONSE_BYTES);
  const maxRedirects = Math.min(options.maxRedirects ?? MAX_REDIRECTS, MAX_REDIRECTS);
  const lookupAll = deps.lookupAll ?? defaultLookupAll;
  const requestOnce = deps.requestOnce ?? nodeRequestOnce;

  const optOut = deps.optOutList ?? optOutListFromEnv();

  const start = new URL(input);
  let current = start;
  const redirects: string[] = [];

  for (;;) {
    if (current.protocol !== "http:" && current.protocol !== "https:") {
      throw new ScanBlockedError("The site redirected to a link that isn't http or https.");
    }
    // Every hop, so another site can't redirect us into an opted-out one.
    if (isOptedOut(current.hostname, optOut)) throw new ScanBlockedError(OPTED_OUT_MESSAGE);
    await assertPublicHost(current.hostname, lookupAll);

    const res = await requestOnce(current, { timeoutMs, maxBytes });
    const location = res.headers["location"];

    if ([301, 302, 303, 307, 308].includes(res.status) && location) {
      if (redirects.length >= maxRedirects) {
        throw new FetchFailedError(`The site redirected more than ${maxRedirects} times.`);
      }
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        throw new FetchFailedError("The site redirected to an invalid link.");
      }
      // Same rules as the link they typed: a redirect mustn't be a way round them.
      if ((next.protocol !== "http:" && next.protocol !== "https:") || (next.port && !ALLOWED_PORTS.has(next.port))) {
        throw new ScanBlockedError("The site redirected to an address we don't scan.");
      }
      redirects.push(next.href);
      current = next;
      continue;
    }

    return {
      url: start.href,
      finalUrl: current.href,
      status: res.status,
      headers: res.headers,
      body: res.body.toString("utf8"),
      truncated: res.truncated,
      redirects,
    };
  }
}
