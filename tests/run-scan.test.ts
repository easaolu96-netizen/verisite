import { describe, expect, it } from "vitest";
import { runScan, type Fetcher } from "@/lib/scanner/run-scan";
import { FetchFailedError } from "@/lib/scanner/safe-fetch";
import type { FetchedResponse } from "@/lib/scanner/types";
import { fake, readFixture } from "./helpers/fixtures";

type Route = { status?: number; headers?: Record<string, string>; body?: string; finalUrl?: string };

/** A fake website: URL -> response. Anything not listed returns the SPA fallback page, like Netlify does. */
function fakeSite(routes: Record<string, Route>, fallback?: Route) {
  const requested: string[] = [];
  const fetcher: Fetcher = async (url) => {
    requested.push(url);
    const route = routes[url] ?? fallback;
    if (!route) throw new FetchFailedError("connection refused");
    const res: FetchedResponse = {
      url,
      finalUrl: route.finalUrl ?? url,
      status: route.status ?? 200,
      headers: route.headers ?? {},
      body: route.body ?? "",
      truncated: false,
      redirects: [],
    };
    return res;
  };
  return { fetcher, requested };
}

describe("runScan on a Lovable app with a leaked service_role key", () => {
  const html = readFixture("lovable-shell.html");
  const origin = "https://invoice-buddy.lovable.app";
  const serviceKey = fake.jwt({ iss: "supabase", ref: "abc", role: "service_role" });

  const site = fakeSite(
    {
      [`${origin}/`]: { headers: { "content-type": "text/html; charset=utf-8" }, body: html },
      [`${origin}/assets/index-DkT3s9xQ.js`]: {
        headers: { "content-type": "application/javascript" },
        body: `const s=createClient("https://abc.supabase.co","${serviceKey}");`,
      },
      // http:// redirects to https://
      "http://invoice-buddy.lovable.app/": { finalUrl: `${origin}/`, headers: { "content-type": "text/html" }, body: html },
    },
    // Lovable serves index.html for every unknown path
    { headers: { "content-type": "text/html" }, body: html },
  );

  it("produces a full report", async () => {
    const report = await runScan("invoice-buddy.lovable.app", site.fetcher);

    expect(report.finalUrl).toBe(`${origin}/`);
    expect(report.platform.builder).toBe("Lovable");
    expect(report.jsFilesScanned).toBe(1);

    const byId = Object.fromEntries(report.checks.map((c) => [c.id, c]));
    expect(byId["seo-empty-shell"].status).toBe("fail");
    expect(byId["secret-supabase-service"].status).toBe("fail");
    // SPA fallback pages for /.env, robots.txt and sitemap.xml are not mistaken for real files
    expect(byId["sec-sensitive-files"].status).toBe("pass");
    expect(byId["seo-robots"].status).toBe("warn");
    expect(byId["seo-sitemap"].status).toBe("fail");

    // Critical secret caps the security score
    expect(report.securityScore).toBeLessThanOrEqual(20);
    expect(report.securityGrade).toBe("F");

    // The full key never appears in the stored report
    expect(JSON.stringify(report)).not.toContain(serviceKey);
  });

  it("only downloads same-origin scripts", async () => {
    await runScan("invoice-buddy.lovable.app", site.fetcher);
    expect(site.requested.some((u) => u.includes("gpteng.co"))).toBe(false);
  });
});

describe("runScan on a well-configured Next.js site", () => {
  const origin = "https://invoicebuddy.example";
  const headers = {
    "content-type": "text/html",
    "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
    "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), microphone=()",
    "x-vercel-id": "iad1::x",
  };
  const site = fakeSite({
    [`${origin}/`]: { headers, body: readFixture("good-site.html") },
    [`${origin}/robots.txt`]: { headers: { "content-type": "text/plain" }, body: `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml` },
    [`${origin}/sitemap.xml`]: { headers: { "content-type": "application/xml" }, body: `<urlset><url><loc>${origin}/</loc></url></urlset>` },
    [`${origin}/_next/static/chunks/main-app-1a2b3c.js`]: { body: "console.log(1)" },
    [`${origin}/_next/static/chunks/app/page-4d5e6f.js`]: { body: "console.log(2)" },
    [`${origin}/.env`]: { status: 404, body: "Not found" },
    [`${origin}/.env.local`]: { status: 404, body: "Not found" },
    [`${origin}/.git/config`]: { status: 404, body: "Not found" },
    "http://invoicebuddy.example/": { finalUrl: `${origin}/`, body: "" },
  });

  it("scores an A on both", async () => {
    const report = await runScan(`${origin}/`, site.fetcher);
    const problems = report.checks.filter((c) => c.status === "fail" || c.status === "warn");
    expect(problems.map((c) => c.id)).toEqual([]);
    expect(report.seoGrade).toBe("A");
    expect(report.securityGrade).toBe("A");
    expect(report.platform.label).toBe("Next.js, hosted on Vercel");
  });
});

describe("runScan errors", () => {
  it("refuses non-HTML responses", async () => {
    const site = fakeSite({ "https://api.example/": { headers: { "content-type": "application/json" }, body: "{}" } });
    await expect(runScan("https://api.example/", site.fetcher)).rejects.toThrow("isn't a web page");
  });

  it("refuses error pages", async () => {
    const site = fakeSite({ "https://down.example/": { status: 503, headers: { "content-type": "text/html" } } });
    await expect(runScan("https://down.example/", site.fetcher)).rejects.toThrow("HTTP 503");
  });
});
