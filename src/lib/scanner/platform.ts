import type { PlatformInfo } from "./types";

interface PlatformInput {
  finalUrl: string;
  html: string;
  headers: Record<string, string>;
  scriptUrls: string[];
}

/**
 * Best guess at what built and hosts the site, from public signals only:
 * the hostname, HTML markers, response headers and asset paths.
 */
export function detectPlatform({ finalUrl, html, headers, scriptUrls }: PlatformInput): PlatformInfo {
  const host = safeHostname(finalUrl);
  const page = html.toLowerCase();
  const assets = scriptUrls.join(" ").toLowerCase();
  const server = (headers["server"] || "").toLowerCase();
  const poweredBy = (headers["x-powered-by"] || "").toLowerCase();

  let builder: string | null = null;
  if (
    /\.(lovable\.app|lovableproject\.com)$/.test(host) ||
    page.includes("gptengineer.js") ||
    page.includes("lovable generated project") ||
    page.includes("lovable.dev")
  ) {
    builder = "Lovable";
  } else if (/\.(bolt\.new|bolt\.host)$/.test(host) || page.includes("bolt.new") || page.includes("stackblitz")) {
    builder = "Bolt";
  } else if (/\.(replit\.app|repl\.co|replit\.dev)$/.test(host) || page.includes("replit.com/public")) {
    builder = "Replit";
  } else if (/\.base44\.app$/.test(host) || page.includes("base44")) {
    builder = "Base44";
  }

  let framework: string | null = null;
  if (
    page.includes("/_next/static") ||
    page.includes("__next_data__") ||
    page.includes("self.__next_f") ||
    assets.includes("/_next/") ||
    poweredBy.includes("next.js")
  ) {
    framework = "Next.js";
  } else if (
    page.includes("/@vite/client") ||
    /\/assets\/index-[\w-]+\.js/.test(page) ||
    /\/assets\/index-[\w-]+\.js/.test(assets) ||
    (page.includes('type="module"') && /<div id=["']root["']/.test(page))
  ) {
    framework = "Vite + React";
  }

  let hosting: string | null = null;
  if (headers["x-vercel-id"] || server.includes("vercel") || host.endsWith(".vercel.app")) {
    hosting = "Vercel";
  } else if (headers["x-nf-request-id"] || server.includes("netlify") || host.endsWith(".netlify.app")) {
    hosting = "Netlify";
  }

  const parts = [builder, framework].filter(Boolean) as string[];
  if (hosting) parts.push(`hosted on ${hosting}`);
  return { builder, framework, host: hosting, label: parts.length ? parts.join(", ") : "Unknown" };
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}
