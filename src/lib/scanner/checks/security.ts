import type { CheerioAPI } from "cheerio";
import type { CheckResult, PlatformInfo } from "../types";
import { headerFixSteps } from "../tips";
import { looksLikeHtml, type TextFile } from "./util";

export interface HttpRedirectResult {
  /** false when nothing answers on plain http (port 80 closed). */
  reachable: boolean;
  finalUrl?: string;
}

export interface SourceMapProbe {
  jsUrl: string;
  mapUrl: string;
  exposed: boolean;
}

export interface SecurityContext {
  $: CheerioAPI;
  finalUrl: string;
  headers: Record<string, string>;
  platform: PlatformInfo;
  homeHtml: string;
  httpRedirect: HttpRedirectResult | null;
  /** Keyed by path, e.g. "/.env". null when the request failed. */
  sensitiveFiles: Record<string, TextFile | null>;
  sourceMaps: SourceMapProbe[];
}

export const SENSITIVE_PATHS = ["/.env", "/.env.local", "/.git/config"];

export const RECOMMENDED_HEADERS = {
  hsts: "Strict-Transport-Security: max-age=63072000; includeSubDomains",
  xcto: "X-Content-Type-Options: nosniff",
  frame: "X-Frame-Options: DENY",
  referrer: "Referrer-Policy: strict-origin-when-cross-origin",
  permissions: "Permissions-Policy: camera=(), microphone=(), geolocation=()",
};

export function runSecurityChecks(ctx: SecurityContext): CheckResult[] {
  return [
    checkHttps(ctx),
    checkHttpRedirect(ctx),
    checkHsts(ctx),
    checkCsp(ctx),
    checkContentTypeOptions(ctx),
    checkFraming(ctx),
    checkReferrerPolicy(ctx),
    checkPermissionsPolicy(ctx),
    checkServerVersion(ctx),
    checkSensitiveFiles(ctx),
    checkSourceMaps(ctx),
  ];
}

const isHttps = (url: string) => url.startsWith("https://");

export function checkHttps({ finalUrl }: SecurityContext): CheckResult {
  const base = {
    id: "sec-https",
    category: "security" as const,
    title: "HTTPS",
    weight: 15,
    why: "Without HTTPS, anyone on the same Wi-Fi can read and change what your users send and receive, including logins. Browsers also label the site \"Not secure\".",
  };
  if (isHttps(finalUrl)) return { ...base, status: "pass", severity: "critical", summary: "The site is served over HTTPS.", fix: [] };
  return {
    ...base,
    status: "fail",
    severity: "critical",
    summary: "The site is served over plain HTTP.",
    fix: [
      "Turn on HTTPS in your host's domain settings. Netlify, Vercel, Lovable, Replit and Cloudflare all give free certificates.",
      "Then turn on \"Force HTTPS\" so http:// links redirect.",
    ],
  };
}

export function checkHttpRedirect({ finalUrl, httpRedirect }: SecurityContext): CheckResult {
  const base = {
    id: "sec-http-redirect",
    category: "security" as const,
    title: "HTTP redirects to HTTPS",
    weight: 8,
    why: "People still type your domain without https://, and old links exist. Those visits should be sent to the secure version automatically.",
  };
  const fix = [
    "In your host's domain settings, turn on \"Force HTTPS\" (Netlify: Domain management > HTTPS. Cloudflare: SSL/TLS > Edge Certificates > Always Use HTTPS).",
    "Check by opening http://yourdomain.com and confirming the address bar switches to https://.",
  ];
  if (!isHttps(finalUrl)) {
    return { ...base, status: "fail", severity: "high", summary: "The site doesn't use HTTPS at all, so there is nothing to redirect to.", fix };
  }
  if (!httpRedirect || !httpRedirect.reachable) {
    return { ...base, status: "pass", severity: "high", summary: "Plain HTTP isn't served at all, which is fine.", fix: [] };
  }
  if (httpRedirect.finalUrl && isHttps(httpRedirect.finalUrl)) {
    return { ...base, status: "pass", severity: "high", summary: "http:// visits are redirected to https://.", fix: [] };
  }
  return { ...base, status: "fail", severity: "high", summary: "The http:// version of the site loads without redirecting to https://.", fix };
}

export function checkHsts({ finalUrl, headers, platform }: SecurityContext): CheckResult {
  const value = headers["strict-transport-security"] || "";
  const maxAge = Number((value.match(/max-age=(\d+)/i) || [])[1] || 0);
  const base = {
    id: "sec-hsts",
    category: "security" as const,
    title: "Strict-Transport-Security header",
    weight: 8,
    why: "This header tells browsers to only ever use HTTPS for your site, which blocks downgrade attacks on public Wi-Fi.",
  };
  const fix = headerFixSteps(platform, [RECOMMENDED_HEADERS.hsts]);
  if (!isHttps(finalUrl)) {
    return { ...base, status: "fail", severity: "medium", summary: "HSTS needs HTTPS, which the site doesn't use yet.", fix };
  }
  if (!value) return { ...base, status: "fail", severity: "medium", summary: "Missing Strict-Transport-Security header.", fix };
  if (maxAge < 15552000) {
    return {
      ...base,
      status: "warn",
      severity: "low",
      summary: `HSTS is set but max-age is short (${maxAge} seconds). Use at least 6 months.`,
      fix,
      evidence: [`strict-transport-security: ${value}`],
    };
  }
  return { ...base, status: "pass", severity: "medium", summary: "HSTS is set.", fix: [], evidence: [`strict-transport-security: ${value}`] };
}

/** Check id -> the header line that fixes it. Used to build one combined fix for all missing headers. */
export function headerLineFor(checkId: string, platform: PlatformInfo): string | null {
  switch (checkId) {
    case "sec-hsts":
      return RECOMMENDED_HEADERS.hsts;
    case "sec-csp":
      return starterCsp(platform).replace("Content-Security-Policy:", "Content-Security-Policy-Report-Only:");
    case "sec-xcto":
      return RECOMMENDED_HEADERS.xcto;
    case "sec-framing":
      return RECOMMENDED_HEADERS.frame;
    case "sec-referrer":
      return RECOMMENDED_HEADERS.referrer;
    case "sec-permissions":
      return RECOMMENDED_HEADERS.permissions;
    default:
      return null;
  }
}

function starterCsp(platform: PlatformInfo): string {
  // Next.js injects inline hydration scripts, so 'unsafe-inline' is needed unless you set up nonces.
  const scriptSrc = platform.framework === "Next.js" ? "'self' 'unsafe-inline'" : "'self'";
  return `Content-Security-Policy: default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'`;
}

export function checkCsp({ $, headers, platform }: SecurityContext): CheckResult {
  const csp = headers["content-security-policy"] || "";
  const reportOnly = headers["content-security-policy-report-only"] || "";
  const metaCsp = $('meta[http-equiv="Content-Security-Policy" i]').attr("content") || "";
  const base = {
    id: "sec-csp",
    category: "security" as const,
    title: "Content-Security-Policy header",
    weight: 10,
    why: "A CSP limits which scripts can run on your page. If an attacker manages to inject a script (through a comment field, a bad npm package or a URL parameter), the browser refuses to run it.",
  };
  const fix = [
    ...headerFixSteps(platform, [starterCsp(platform).replace("Content-Security-Policy:", "Content-Security-Policy-Report-Only:")]),
    "That's report-only mode: nothing breaks, but the browser console lists anything the policy would block. Add the domains you really use (analytics, fonts, payment scripts) to the right directive.",
    "When the console is clean, rename the header to Content-Security-Policy.",
  ];
  if (csp || metaCsp) {
    return {
      ...base,
      status: "pass",
      severity: "medium",
      summary: csp ? "A Content-Security-Policy header is set." : "A Content-Security-Policy is set with a <meta> tag.",
      fix: [],
      evidence: [`content-security-policy: ${(csp || metaCsp).slice(0, 300)}`],
    };
  }
  if (reportOnly) {
    return {
      ...base,
      status: "warn",
      severity: "low",
      summary: "CSP is in report-only mode, so it doesn't block anything yet.",
      fix: ["Once the browser console shows no CSP reports on your main pages, rename Content-Security-Policy-Report-Only to Content-Security-Policy."],
    };
  }
  return { ...base, status: "fail", severity: "medium", summary: "Missing Content-Security-Policy header.", fix };
}

export function checkContentTypeOptions({ headers, platform }: SecurityContext): CheckResult {
  const value = (headers["x-content-type-options"] || "").toLowerCase();
  const base = {
    id: "sec-xcto",
    category: "security" as const,
    title: "X-Content-Type-Options header",
    weight: 5,
    why: "Stops browsers from guessing file types, which prevents an uploaded text file from being run as a script.",
  };
  if (value.includes("nosniff")) return { ...base, status: "pass", severity: "low", summary: "X-Content-Type-Options: nosniff is set.", fix: [] };
  return { ...base, status: "fail", severity: "low", summary: "Missing X-Content-Type-Options: nosniff.", fix: headerFixSteps(platform, [RECOMMENDED_HEADERS.xcto]) };
}

export function checkFraming({ headers, platform }: SecurityContext): CheckResult {
  const xfo = (headers["x-frame-options"] || "").toUpperCase();
  const frameAncestors = /frame-ancestors/i.test(headers["content-security-policy"] || "");
  const base = {
    id: "sec-framing",
    category: "security" as const,
    title: "Clickjacking protection",
    weight: 6,
    why: "Without this, another site can load yours in an invisible frame and trick users into clicking buttons they can't see (clickjacking).",
  };
  if (frameAncestors) return { ...base, status: "pass", severity: "medium", summary: "CSP frame-ancestors controls who can frame the site.", fix: [] };
  if (xfo === "DENY" || xfo === "SAMEORIGIN") return { ...base, status: "pass", severity: "medium", summary: `X-Frame-Options: ${xfo} is set.`, fix: [] };
  return {
    ...base,
    status: "fail",
    severity: "medium",
    summary: "Neither X-Frame-Options nor CSP frame-ancestors is set.",
    fix: headerFixSteps(platform, [RECOMMENDED_HEADERS.frame]),
  };
}

export function checkReferrerPolicy({ headers, platform }: SecurityContext): CheckResult {
  const value = (headers["referrer-policy"] || "").toLowerCase();
  const base = {
    id: "sec-referrer",
    category: "security" as const,
    title: "Referrer-Policy header",
    weight: 4,
    why: "Controls how much of your page URL is sent to other sites when users click a link. Full URLs can leak reset tokens or private IDs.",
  };
  if (!value) return { ...base, status: "warn", severity: "low", summary: "Missing Referrer-Policy header.", fix: headerFixSteps(platform, [RECOMMENDED_HEADERS.referrer]) };
  if (value.includes("unsafe-url")) {
    return { ...base, status: "warn", severity: "low", summary: "Referrer-Policy is unsafe-url, which sends full URLs to every site.", fix: headerFixSteps(platform, [RECOMMENDED_HEADERS.referrer]) };
  }
  return { ...base, status: "pass", severity: "low", summary: `Referrer-Policy: ${value}`, fix: [] };
}

export function checkPermissionsPolicy({ headers, platform }: SecurityContext): CheckResult {
  const value = headers["permissions-policy"] || "";
  const base = {
    id: "sec-permissions",
    category: "security" as const,
    title: "Permissions-Policy header",
    weight: 3,
    why: "Turns off browser features you don't use (camera, microphone, location), so an injected script can't ask for them.",
  };
  if (value) return { ...base, status: "pass", severity: "low", summary: "Permissions-Policy is set.", fix: [] };
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: "Missing Permissions-Policy header.",
    fix: headerFixSteps(platform, [RECOMMENDED_HEADERS.permissions]).concat("Leave out any feature your app actually uses."),
  };
}

export function checkServerVersion({ headers }: SecurityContext): CheckResult {
  const leaks = ["server", "x-powered-by"]
    .filter((h) => headers[h] && /\d+\.\d+/.test(headers[h]))
    .map((h) => `${h}: ${headers[h]}`);
  const base = {
    id: "sec-server-version",
    category: "security" as const,
    title: "Server version numbers",
    weight: 3,
    why: "Exact version numbers let attackers look up known bugs for that version without any guesswork.",
  };
  if (leaks.length === 0) return { ...base, status: "pass", severity: "low", summary: "Server headers don't reveal version numbers.", fix: [] };
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: "Response headers reveal software version numbers.",
    fix: [
      "Express: add app.disable(\"x-powered-by\").",
      "Next.js: set poweredByHeader: false in next.config.",
      "Nginx: add server_tokens off; to the http block.",
      "Keep that software updated either way.",
    ],
    evidence: leaks,
  };
}

/**
 * A sensitive file only counts as exposed when it returns 200 AND looks like the real thing.
 * Single-page apps return their index.html for every path, which is not a leak.
 */
export function isRealSensitiveFile(path: string, file: TextFile | null, homeHtml: string): boolean {
  if (!file || file.status !== 200) return false;
  const body = file.body.trim();
  if (!body || looksLikeHtml(file)) return false;
  if (body === homeHtml.trim()) return false;
  if (path.startsWith("/.git")) return /\[core\]|repositoryformatversion/i.test(body);
  return /^\s*(export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=/m.test(body);
}

export function checkSensitiveFiles({ sensitiveFiles, homeHtml }: SecurityContext): CheckResult {
  const exposed = Object.entries(sensitiveFiles).filter(([path, file]) => isRealSensitiveFile(path, file, homeHtml));
  const base = {
    id: "sec-sensitive-files",
    category: "security" as const,
    title: "Exposed .env and .git files",
    weight: 20,
    why: ".env files hold your secret keys and .git/config can let anyone download your source code. They should never be publicly reachable.",
  };
  if (exposed.length === 0) {
    return { ...base, status: "pass", severity: "critical", summary: `${SENSITIVE_PATHS.join(", ")} are not publicly readable.`, fix: [] };
  }
  return {
    ...base,
    status: "fail",
    severity: "critical",
    summary: `Anyone can download: ${exposed.map(([p]) => p).join(", ")}.`,
    fix: [
      "Treat every key in that file as stolen. Rotate (regenerate) each one in its provider's dashboard now, before anything else.",
      "Delete the file from your public/ or build output folder and redeploy.",
      "Add .env* and .git to .gitignore and check your host only deploys the build folder (dist/, .next/, build/).",
      "Open the URL again in a private window to confirm it's gone.",
    ],
    // We report only that the file exists and its rough size. Its contents are never stored.
    evidence: exposed.map(([p, f]) => {
      if (p.startsWith("/.git")) return `${p} returned a git config file`;
      const keys = (f!.body.match(/^\s*(export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=/gm) || []).length;
      return `${p} returned ${keys} KEY=value line${keys === 1 ? "" : "s"}`;
    }),
  };
}

export function checkSourceMaps({ sourceMaps }: SecurityContext): CheckResult {
  const exposed = sourceMaps.filter((s) => s.exposed);
  const base = {
    id: "sec-source-maps",
    category: "security" as const,
    title: "Public source maps",
    weight: 5,
    why: "Source maps rebuild your original, readable source code from the minified bundle. That makes it much easier for someone to find hidden API routes, logic bugs and keys.",
  };
  if (exposed.length === 0) {
    return {
      ...base,
      status: "pass",
      severity: "low",
      summary: sourceMaps.length ? "No public .js.map files found." : "No JavaScript files to check for source maps.",
      fix: [],
    };
  }
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: `${exposed.length} source map file${exposed.length === 1 ? " is" : "s are"} publicly reachable.`,
    fix: [
      "Vite: set build.sourcemap to false (or \"hidden\") in vite.config.ts.",
      "Next.js: make sure productionBrowserSourceMaps is not true in next.config.",
      "If you need source maps for error tracking (Sentry), upload them there and don't deploy them.",
    ],
    evidence: exposed.slice(0, 5).map((s) => s.mapUrl),
  };
}
