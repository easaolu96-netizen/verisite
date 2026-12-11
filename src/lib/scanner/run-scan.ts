import * as cheerio from "cheerio";
import type { FetchedResponse, ScanReport } from "./types";
import {
  FetchFailedError,
  MAX_RESPONSE_BYTES,
  ScanBlockedError,
  normalizeScanUrl,
  safeFetch,
  type SafeFetchOptions,
} from "./safe-fetch";
import { detectPlatform } from "./platform";
import { runSeoChecks } from "./checks/seo";
import { SENSITIVE_PATHS, runSecurityChecks, type HttpRedirectResult, type SourceMapProbe } from "./checks/security";
import { findSecrets, runSecretChecks, type ScriptSource } from "./checks/secrets";
import { looksLikeHtml, type TextFile } from "./checks/util";
import { computeScores, gradeFor } from "./scoring";

export const MAX_JS_FILES = 10;
export const MAX_JS_TOTAL_BYTES = 5 * 1024 * 1024;
const SMALL_FILE_BYTES = 512 * 1024;
const PROBE_BYTES = 64 * 1024;
const MAX_SOURCE_MAP_PROBES = 3;
/** Stop starting new JS downloads after this, so one slow site can't hold a scan forever. */
const JS_PHASE_DEADLINE_MS = 20_000;

export type Fetcher = (url: string, options?: SafeFetchOptions) => Promise<FetchedResponse>;

const defaultFetcher: Fetcher = (url, options) => safeFetch(url, options);

/** Fetch a small file and never throw: a missing robots.txt is a finding, not an error. */
async function fetchText(fetcher: Fetcher, url: string, maxBytes: number): Promise<TextFile | null> {
  try {
    const res = await fetcher(url, { maxBytes });
    return { url: res.finalUrl, status: res.status, contentType: res.headers["content-type"] || "", body: res.body };
  } catch {
    return null;
  }
}

/** Same-origin `<script src>` URLs, in page order, de-duplicated, at most 10. */
export function collectScriptUrls($: cheerio.CheerioAPI, pageUrl: string): string[] {
  const origin = new URL(pageUrl).origin;
  const urls: string[] = [];
  $("script[src]").each((_, el) => {
    const src = $(el).attr("src");
    if (!src) return;
    try {
      const abs = new URL(src, pageUrl);
      abs.hash = "";
      if (abs.origin === origin && !urls.includes(abs.href)) urls.push(abs.href);
    } catch {
      // Ignore malformed src values.
    }
  });
  return urls.slice(0, MAX_JS_FILES);
}

/** Downloads JS files one at a time until we hit 10 files or 5 MB in total. */
async function fetchScripts(fetcher: Fetcher, urls: string[]): Promise<ScriptSource[]> {
  const started = Date.now();
  const scripts: ScriptSource[] = [];
  let remaining = MAX_JS_TOTAL_BYTES;

  for (const url of urls) {
    if (remaining <= 0 || Date.now() - started > JS_PHASE_DEADLINE_MS) break;
    try {
      const res = await fetcher(url, { maxBytes: remaining });
      if (res.status !== 200) continue;
      remaining -= Buffer.byteLength(res.body);
      scripts.push({ url: res.finalUrl, content: res.body });
    } catch {
      // One broken script shouldn't fail the whole scan.
    }
  }
  return scripts;
}

async function probeSourceMaps(fetcher: Fetcher, scripts: ScriptSource[], pageOrigin: string): Promise<SourceMapProbe[]> {
  const probes = scripts.slice(0, MAX_SOURCE_MAP_PROBES).map(async (script): Promise<SourceMapProbe | null> => {
    const declared = script.content.match(/\/\/[#@]\s*sourceMappingURL=(\S+)\s*$/m)?.[1];
    if (declared?.startsWith("data:")) return null; // Inline maps are part of the file itself.
    let mapUrl: string;
    try {
      mapUrl = new URL(declared || `${script.url}.map`, script.url).href;
    } catch {
      return null;
    }
    if (new URL(mapUrl).origin !== pageOrigin) return null;
    const file = await fetchText(fetcher, mapUrl, PROBE_BYTES);
    const exposed = !!file && file.status === 200 && !looksLikeHtml(file) && file.body.includes('"mappings"');
    return { jsUrl: script.url, mapUrl, exposed };
  });
  return (await Promise.all(probes)).filter((p): p is SourceMapProbe => p !== null);
}

async function checkHttpVersion(fetcher: Fetcher, finalUrl: string): Promise<HttpRedirectResult | null> {
  const url = new URL(finalUrl);
  if (url.protocol !== "https:") return null;
  url.protocol = "http:";
  try {
    const res = await fetcher(url.origin + "/", { maxBytes: PROBE_BYTES });
    return { reachable: true, finalUrl: res.finalUrl };
  } catch {
    // Port 80 closed or refusing: plain HTTP isn't served, which is fine.
    return { reachable: false };
  }
}

async function fetchSitemap(fetcher: Fetcher, origin: string, robots: TextFile | null): Promise<TextFile | null> {
  const direct = await fetchText(fetcher, `${origin}/sitemap.xml`, MAX_RESPONSE_BYTES);
  if (direct && direct.status === 200 && !looksLikeHtml(direct)) return direct;

  // Some sites keep the sitemap elsewhere and point to it from robots.txt.
  const declared = robots && !looksLikeHtml(robots) ? robots.body.match(/^\s*sitemap:\s*(\S+)/im)?.[1] : undefined;
  if (declared) {
    const viaRobots = await fetchText(fetcher, declared, MAX_RESPONSE_BYTES);
    if (viaRobots) return viaRobots;
  }
  return direct;
}

/**
 * Runs a full scan of one URL. Throws ScanBlockedError / FetchFailedError with a
 * message that can be shown to the user when the page itself can't be scanned.
 */
export async function runScan(input: string, fetcher: Fetcher = defaultFetcher): Promise<ScanReport> {
  const target = normalizeScanUrl(input);
  const main = await fetcher(target.href);

  if (main.status === 401 || main.status === 403 || main.status === 429) {
    throw new FetchFailedError(
      `The site refused our scanner (HTTP ${main.status}). It's behind a login, or its firewall blocks automated requests.`,
    );
  }
  if (main.status >= 400) {
    throw new FetchFailedError(`The page returned an error (HTTP ${main.status}), so there's nothing to scan.`);
  }
  const contentType = main.headers["content-type"] || "";
  if (contentType && !contentType.includes("html")) {
    throw new FetchFailedError("That link isn't a web page (it returned " + contentType.split(";")[0] + ").");
  }

  const $ = cheerio.load(main.body);
  const finalUrl = main.finalUrl;
  const origin = new URL(finalUrl).origin;
  const scriptUrls = collectScriptUrls($, finalUrl);

  const robotsPromise = fetchText(fetcher, `${origin}/robots.txt`, SMALL_FILE_BYTES);
  const [robots, sitemap, scripts, httpRedirect, sensitiveEntries] = await Promise.all([
    robotsPromise,
    robotsPromise.then((r) => fetchSitemap(fetcher, origin, r)),
    fetchScripts(fetcher, scriptUrls),
    checkHttpVersion(fetcher, finalUrl),
    Promise.all(SENSITIVE_PATHS.map(async (p) => [p, await fetchText(fetcher, origin + p, PROBE_BYTES)] as const)),
  ]);
  const sourceMaps = await probeSourceMaps(fetcher, scripts, origin);

  const platform = detectPlatform({ finalUrl, html: main.body, headers: main.headers, scriptUrls });

  // The HTML itself is scanned too: inline scripts and __NEXT_DATA__ can carry keys.
  const secretFindings = findSecrets([{ url: finalUrl, content: main.body }, ...scripts]);

  const checks = [
    ...runSeoChecks({ $, finalUrl, platform, robots, sitemap }),
    ...runSecurityChecks({
      $,
      finalUrl,
      headers: main.headers,
      platform,
      homeHtml: main.body,
      httpRedirect,
      sensitiveFiles: Object.fromEntries(sensitiveEntries),
      sourceMaps,
    }),
    ...runSecretChecks(secretFindings, platform),
  ];

  const { seoScore, securityScore } = computeScores(checks);
  return {
    url: target.href,
    finalUrl,
    platform,
    checks,
    seoScore,
    securityScore,
    seoGrade: gradeFor(seoScore),
    securityGrade: gradeFor(securityScore),
    jsFilesScanned: scripts.length,
    scannedAt: new Date().toISOString(),
  };
}

export { ScanBlockedError, FetchFailedError };
