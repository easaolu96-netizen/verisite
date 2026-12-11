import type { PlatformInfo } from "./types";

/**
 * Fix steps that depend on where the site is built or hosted. Generic advice like
 * "add a header" is useless to someone on Lovable who doesn't know where headers live,
 * so each helper returns steps for the specific platform we detected.
 */

/** Where to set HTTP response headers. `lines` are the exact header lines to add. */
export function headerFixSteps(platform: PlatformInfo, lines: string[]): string[] {
  const block = lines.join("\n  ");

  if (platform.builder === "Lovable" || platform.builder === "Base44") {
    return [
      `${platform.builder}'s own hosting doesn't let you set response headers.`,
      "Connect the project to GitHub, then deploy that repo on Netlify (free).",
      `Add a file called public/_headers containing:\n/*\n  ${block}`,
      "Redeploy, then scan again.",
    ];
  }
  if (platform.framework === "Next.js") {
    const entries = lines
      .map((l) => {
        const i = l.indexOf(":");
        return `      { key: "${l.slice(0, i)}", value: "${l.slice(i + 1).trim()}" },`;
      })
      .join("\n");
    return [
      "Open next.config.ts (or next.config.js).",
      `Add a headers() function:\nasync headers() {\n  return [{\n    source: "/:path*",\n    headers: [\n${entries}\n    ],\n  }];\n}`,
      "Redeploy, then scan again.",
    ];
  }
  if (platform.host === "Vercel") {
    const entries = lines
      .map((l) => {
        const i = l.indexOf(":");
        return `      { "key": "${l.slice(0, i)}", "value": "${l.slice(i + 1).trim()}" }`;
      })
      .join(",\n");
    return [
      "Create or open vercel.json in the project root.",
      `Add:\n{\n  "headers": [{\n    "source": "/(.*)",\n    "headers": [\n${entries}\n    ]\n  }]\n}`,
      "Redeploy, then scan again.",
    ];
  }
  if (platform.builder === "Replit") {
    return [
      "Open your server file (usually index.js or server.js).",
      `Before your routes, add a middleware that sets these headers on every response:\n  ${block}`,
      "In Express that's app.use((req, res, next) => { res.setHeader(name, value); next(); }) for each one.",
      "Redeploy, then scan again.",
    ];
  }
  // Bolt deploys to Netlify by default, and Netlify is the most common free host for Vite apps.
  return [
    `Create a file called public/_headers (Netlify and Cloudflare Pages both read it) containing:\n/*\n  ${block}`,
    "If you host somewhere else, set the same headers in that host's config.",
    "Redeploy, then scan again.",
  ];
}

/** How to fix a page whose content only appears after JavaScript runs. */
export function emptyShellFixSteps(platform: PlatformInfo): string[] {
  if (platform.framework === "Next.js") {
    return [
      "Find the page component for this URL. If it starts with \"use client\" and loads content in useEffect, that content is invisible to crawlers.",
      "Move the data loading into a Server Component (an async page without \"use client\") so the HTML ships with the text in it.",
      "Keep \"use client\" only on small interactive parts like buttons and forms.",
      "View the page source (Ctrl+U) and check your headline and main text are in it.",
    ];
  }
  const builder = platform.builder ?? "your builder";
  return [
    `Your app is a single-page React app, so the HTML is an empty <div id="root"> until JavaScript runs.`,
    `Quick fix: put a real <title>, meta description, Open Graph tags and a short text summary of the page in index.html, outside #root, so crawlers and link previews get something.`,
    `Better fix: add prerendering. Ask ${builder}: "Add vite-plugin-prerender (or react-snap) so every public route is rendered to static HTML at build time."`,
    "Best fix for content-heavy sites: move the public pages (home, pricing, blog) to Next.js or Astro, which send full HTML.",
    "View the page source (Ctrl+U) and check your headline and main text are in it.",
  ];
}

/** Where meta tags go for this platform. */
export function headTagFixSteps(platform: PlatformInfo, tags: string[]): string[] {
  const block = tags.join("\n");
  if (platform.framework === "Next.js") {
    return [
      "In app/layout.tsx (site-wide) or the page.tsx for this URL, export a metadata object.",
      `Next.js turns it into these tags:\n${block}`,
      "Use generateMetadata() for pages where the text depends on data.",
    ];
  }
  return [
    "Open index.html in the project root.",
    `Add inside <head>:\n${block}`,
    "If different pages need different tags, also add react-helmet-async and set them per route, but keep the index.html defaults.",
  ];
}

export function robotsFixSteps(platform: PlatformInfo, siteOrigin: string): string[] {
  if (platform.framework === "Next.js") {
    return [
      "Create app/robots.ts that returns { rules: { userAgent: \"*\", allow: \"/\" }, sitemap: \"" +
        siteOrigin +
        "/sitemap.xml\" }.",
      "Deploy, then open " + siteOrigin + "/robots.txt to check it.",
    ];
  }
  return [
    `Create public/robots.txt containing:\nUser-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml`,
    "Deploy, then open " + siteOrigin + "/robots.txt to check it shows that text and not your app.",
  ];
}

export function sitemapFixSteps(platform: PlatformInfo, siteOrigin: string): string[] {
  if (platform.framework === "Next.js") {
    return [
      "Create app/sitemap.ts that returns an array of { url, lastModified } for every public page.",
      "Deploy, then submit " + siteOrigin + "/sitemap.xml in Google Search Console.",
    ];
  }
  return [
    `Create public/sitemap.xml listing every public page, for example:\n<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteOrigin}/</loc></url>\n</urlset>`,
    "Deploy, then submit " + siteOrigin + "/sitemap.xml in Google Search Console.",
  ];
}

/** Where secret-using code should live instead of the browser bundle. */
export function serverSideHome(platform: PlatformInfo): string {
  if (platform.builder === "Lovable") return "a Supabase Edge Function (Lovable can create one for you)";
  if (platform.framework === "Next.js") return "a Route Handler (app/api/.../route.ts) or a Server Action";
  if (platform.builder === "Replit") return "your Replit backend (the Express server), reading the key from Replit Secrets";
  if (platform.host === "Netlify" || platform.builder === "Bolt") return "a Netlify Function";
  if (platform.host === "Vercel") return "a Vercel serverless function";
  return "a server-side function (Supabase Edge Function, Netlify Function or similar)";
}

export function envVarHint(platform: PlatformInfo): string {
  if (platform.framework === "Vite + React" || platform.builder === "Lovable" || platform.builder === "Bolt") {
    return "Any env var starting with VITE_ is copied into the browser bundle. Never put a secret key in a VITE_ variable.";
  }
  if (platform.framework === "Next.js") {
    return "Any env var starting with NEXT_PUBLIC_ is copied into the browser bundle. Never put a secret key in a NEXT_PUBLIC_ variable.";
  }
  return "Keys in frontend code are visible to anyone who opens DevTools.";
}
