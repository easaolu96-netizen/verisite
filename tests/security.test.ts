import { describe, expect, it } from "vitest";
import * as cheerio from "cheerio";
import {
  checkCsp,
  checkContentTypeOptions,
  checkFraming,
  checkHsts,
  checkHttpRedirect,
  checkHttps,
  checkPermissionsPolicy,
  checkReferrerPolicy,
  checkSensitiveFiles,
  checkServerVersion,
  checkSourceMaps,
  headerLineFor,
  isRealSensitiveFile,
  runSecurityChecks,
  type SecurityContext,
} from "@/lib/scanner/checks/security";
import { LOVABLE_PLATFORM, UNKNOWN_PLATFORM } from "./helpers/fixtures";

const HOME_HTML = "<!doctype html><html><body><div id=\"root\"></div></body></html>";

function ctx(extra: Partial<SecurityContext> = {}): SecurityContext {
  return {
    $: cheerio.load(HOME_HTML),
    finalUrl: "https://site.example/",
    headers: {},
    platform: UNKNOWN_PLATFORM,
    homeHtml: HOME_HTML,
    httpRedirect: { reachable: true, finalUrl: "https://site.example/" },
    sensitiveFiles: {},
    sourceMaps: [],
    ...extra,
  };
}

const file = (body: string, contentType = "text/plain", status = 200) => ({
  url: "https://site.example/.env",
  status,
  contentType,
  body,
});

describe("HTTPS", () => {
  it("passes https and fails http", () => {
    expect(checkHttps(ctx()).status).toBe("pass");
    expect(checkHttps(ctx({ finalUrl: "http://site.example/" })).status).toBe("fail");
  });

  it("http -> https redirect", () => {
    expect(checkHttpRedirect(ctx()).status).toBe("pass");
    expect(checkHttpRedirect(ctx({ httpRedirect: { reachable: false } })).status).toBe("pass");
    expect(
      checkHttpRedirect(ctx({ httpRedirect: { reachable: true, finalUrl: "http://site.example/" } })).status,
    ).toBe("fail");
  });
});

describe("security headers", () => {
  const strong = {
    "strict-transport-security": "max-age=63072000; includeSubDomains",
    "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=()",
  };

  it("passes all with strong headers", () => {
    const c = ctx({ headers: strong });
    for (const check of [checkHsts, checkCsp, checkContentTypeOptions, checkFraming, checkReferrerPolicy, checkPermissionsPolicy]) {
      expect(check(c).status, check.name).toBe("pass");
    }
  });

  it("flags every missing header", () => {
    const c = ctx();
    expect(checkHsts(c).status).toBe("fail");
    expect(checkCsp(c).status).toBe("fail");
    expect(checkContentTypeOptions(c).status).toBe("fail");
    expect(checkFraming(c).status).toBe("fail");
    expect(checkReferrerPolicy(c).status).toBe("warn");
    expect(checkPermissionsPolicy(c).status).toBe("warn");
  });

  it("warns on a short HSTS max-age", () => {
    expect(checkHsts(ctx({ headers: { "strict-transport-security": "max-age=300" } })).status).toBe("warn");
  });

  it("accepts X-Frame-Options instead of frame-ancestors", () => {
    expect(checkFraming(ctx({ headers: { "x-frame-options": "SAMEORIGIN" } })).status).toBe("pass");
  });

  it("warns on report-only CSP", () => {
    expect(checkCsp(ctx({ headers: { "content-security-policy-report-only": "default-src 'self'" } })).status).toBe("warn");
  });

  it("gives platform-specific header steps", () => {
    const steps = checkContentTypeOptions(ctx({ platform: LOVABLE_PLATFORM })).fix.join(" ");
    expect(steps).toContain("Lovable");
    expect(steps).toContain("_headers");
  });
});

describe("server version headers", () => {
  it("warns when a version number is exposed", () => {
    const r = checkServerVersion(ctx({ headers: { server: "nginx/1.18.0", "x-powered-by": "Express" } }));
    expect(r.status).toBe("warn");
    expect(r.evidence).toEqual(["server: nginx/1.18.0"]);
  });
  it("passes when there's no version", () => {
    expect(checkServerVersion(ctx({ headers: { server: "Netlify", "x-powered-by": "Next.js" } })).status).toBe("pass");
  });
});

describe("sensitive files", () => {
  it("ignores the SPA fallback page served for /.env", () => {
    expect(isRealSensitiveFile("/.env", file(HOME_HTML, "text/html"), HOME_HTML)).toBe(false);
    // Same HTML but served without an HTML content type
    expect(isRealSensitiveFile("/.env", file(HOME_HTML, "application/octet-stream"), HOME_HTML)).toBe(false);
  });

  it("ignores 404s and empty bodies", () => {
    expect(isRealSensitiveFile("/.env", file("API_KEY=1", "text/plain", 404), HOME_HTML)).toBe(false);
    expect(isRealSensitiveFile("/.env", file("", "text/plain"), HOME_HTML)).toBe(false);
  });

  it("detects a real .env file", () => {
    expect(isRealSensitiveFile("/.env", file("# config\nDATABASE_URL=postgres://x\nAPI_KEY=abc"), HOME_HTML)).toBe(true);
  });

  it("detects a real .git/config", () => {
    const git = "[core]\n\trepositoryformatversion = 0\n\tfilemode = true\n";
    expect(isRealSensitiveFile("/.git/config", file(git), HOME_HTML)).toBe(true);
    expect(isRealSensitiveFile("/.git/config", file("Not found"), HOME_HTML)).toBe(false);
  });

  it("fails as critical and never includes file contents", () => {
    const r = checkSensitiveFiles(
      ctx({ sensitiveFiles: { "/.env": file("SECRET_KEY=supersecretvalue123\nOTHER=1"), "/.git/config": null } }),
    );
    expect(r.status).toBe("fail");
    expect(r.severity).toBe("critical");
    expect(JSON.stringify(r)).not.toContain("supersecretvalue123");
    expect(r.evidence).toEqual(["/.env returned 2 KEY=value lines"]);
  });

  it("passes when every probe is the SPA fallback", () => {
    const fallback = file(HOME_HTML, "text/html");
    const r = checkSensitiveFiles(ctx({ sensitiveFiles: { "/.env": fallback, "/.env.local": fallback, "/.git/config": fallback } }));
    expect(r.status).toBe("pass");
  });
});

describe("source maps", () => {
  it("warns when a map is public", () => {
    const r = checkSourceMaps(
      ctx({ sourceMaps: [{ jsUrl: "https://site.example/a.js", mapUrl: "https://site.example/a.js.map", exposed: true }] }),
    );
    expect(r.status).toBe("warn");
  });
  it("passes otherwise", () => {
    expect(checkSourceMaps(ctx()).status).toBe("pass");
  });
});

describe("headerLineFor", () => {
  it("maps every header check to the line that fixes it", () => {
    for (const id of ["sec-hsts", "sec-csp", "sec-xcto", "sec-framing", "sec-referrer", "sec-permissions"]) {
      expect(headerLineFor(id, UNKNOWN_PLATFORM)).toMatch(/^[A-Za-z-]+: /);
    }
    // CSP starts in report-only mode so it can't break the site on day one
    expect(headerLineFor("sec-csp", UNKNOWN_PLATFORM)).toMatch(/^Content-Security-Policy-Report-Only:/);
    expect(headerLineFor("sec-https", UNKNOWN_PLATFORM)).toBeNull();
  });
});

describe("runSecurityChecks", () => {
  it("returns every security check", () => {
    const results = runSecurityChecks(ctx());
    expect(results).toHaveLength(11);
    expect(new Set(results.map((r) => r.id)).size).toBe(11);
  });
});
