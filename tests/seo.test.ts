import { describe, expect, it } from "vitest";
import {
  blocksWholeSite,
  checkCanonical,
  checkEmptyShell,
  checkFavicon,
  checkH1,
  checkImageAlt,
  checkLang,
  checkMetaDescription,
  checkOpenGraph,
  checkRobots,
  checkSitemap,
  checkTitle,
  checkTwitterCard,
  checkViewport,
  runSeoChecks,
  type SeoContext,
} from "@/lib/scanner/checks/seo";
import { LOVABLE_PLATFORM, UNKNOWN_PLATFORM, loadFixture } from "./helpers/fixtures";

function ctx(fixture: string, extra: Partial<SeoContext> = {}): SeoContext {
  return {
    $: loadFixture(fixture),
    finalUrl: "https://site.example/",
    platform: UNKNOWN_PLATFORM,
    robots: null,
    sitemap: null,
    ...extra,
  };
}

const textFile = (body: string, contentType = "text/plain", status = 200) => ({
  url: "https://site.example/x",
  status,
  contentType,
  body,
});

describe("empty-shell check", () => {
  it("fails a Lovable-style empty #root page as critical with the exact headline", () => {
    const result = checkEmptyShell(ctx("lovable-shell.html", { platform: LOVABLE_PLATFORM }));
    expect(result.status).toBe("fail");
    expect(result.severity).toBe("critical");
    expect(result.summary).toContain(
      "Google and social media see an almost blank page because your content only loads with JavaScript.",
    );
    // Fix tips mention the builder by name.
    expect(result.fix.join(" ")).toContain("Lovable");
  });

  it("ignores <noscript> text when counting visible text", () => {
    expect(checkEmptyShell(ctx("lovable-shell.html")).status).toBe("fail");
  });

  it("passes a server-rendered page", () => {
    expect(checkEmptyShell(ctx("good-site.html")).status).toBe("pass");
  });
});

describe("title", () => {
  it("passes a 10-60 character title", () => {
    expect(checkTitle(ctx("good-site.html")).status).toBe("pass");
  });
  it("warns on a too-short title", () => {
    const r = checkTitle(ctx("messy-site.html"));
    expect(r.status).toBe("warn");
    expect(r.summary).toContain("4 characters");
  });
});

describe("meta description", () => {
  it("passes 50-160 characters", () => {
    expect(checkMetaDescription(ctx("good-site.html")).status).toBe("pass");
  });
  it("warns when too short (Lovable default)", () => {
    expect(checkMetaDescription(ctx("lovable-shell.html")).status).toBe("warn");
  });
  it("warns when too long", () => {
    expect(checkMetaDescription(ctx("messy-site.html")).status).toBe("warn");
  });
});

describe("h1", () => {
  it("passes exactly one", () => expect(checkH1(ctx("good-site.html")).status).toBe("pass"));
  it("fails none", () => expect(checkH1(ctx("lovable-shell.html")).status).toBe("fail"));
  it("warns on several", () => {
    const r = checkH1(ctx("messy-site.html"));
    expect(r.status).toBe("warn");
    expect(r.summary).toContain("3");
  });
});

describe("social tags", () => {
  it("Open Graph: pass when all three are set", () => expect(checkOpenGraph(ctx("good-site.html")).status).toBe("pass"));
  it("Open Graph: warn when some are missing", () => {
    const r = checkOpenGraph(ctx("messy-site.html"));
    expect(r.status).toBe("warn");
    expect(r.summary).toContain("og:description");
    expect(r.summary).toContain("og:image");
  });
  it("Twitter card: pass and warn", () => {
    expect(checkTwitterCard(ctx("good-site.html")).status).toBe("pass");
    expect(checkTwitterCard(ctx("messy-site.html")).status).toBe("warn");
  });
});

describe("head basics", () => {
  it("canonical", () => {
    expect(checkCanonical(ctx("good-site.html")).status).toBe("pass");
    expect(checkCanonical(ctx("lovable-shell.html")).status).toBe("warn");
  });
  it("lang", () => {
    expect(checkLang(ctx("good-site.html")).status).toBe("pass");
    expect(checkLang(ctx("messy-site.html")).status).toBe("fail");
  });
  it("viewport", () => {
    expect(checkViewport(ctx("good-site.html")).status).toBe("pass");
    expect(checkViewport(ctx("messy-site.html")).status).toBe("fail");
  });
  it("favicon", () => {
    expect(checkFavicon(ctx("good-site.html")).status).toBe("pass");
    expect(checkFavicon(ctx("messy-site.html")).status).toBe("warn");
  });
});

describe("image alt", () => {
  it("treats alt=\"\" as fine", () => expect(checkImageAlt(ctx("good-site.html")).status).toBe("pass"));
  it("counts images without alt", () => {
    const r = checkImageAlt(ctx("messy-site.html"));
    expect(r.status).toBe("warn");
    expect(r.summary).toBe("2 of 3 images have no alt attribute.");
  });
});

describe("robots.txt", () => {
  it("detects Disallow: / for all crawlers", () => {
    expect(blocksWholeSite("User-agent: *\nDisallow: /")).toBe(true);
    expect(blocksWholeSite("User-agent: Googlebot\nUser-agent: *\nDisallow: /\n")).toBe(true);
  });
  it("doesn't flag partial or bot-specific blocks", () => {
    expect(blocksWholeSite("User-agent: *\nDisallow: /admin\nAllow: /")).toBe(false);
    expect(blocksWholeSite("User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nAllow: /")).toBe(false);
    expect(blocksWholeSite("User-agent: *\nDisallow:")).toBe(false);
  });
  it("fails when it blocks the site", () => {
    const r = checkRobots(ctx("good-site.html", { robots: textFile("User-agent: *\nDisallow: /") }));
    expect(r.status).toBe("fail");
  });
  it("warns when missing or when the SPA returns HTML instead", () => {
    expect(checkRobots(ctx("good-site.html")).status).toBe("warn");
    const spa = checkRobots(ctx("good-site.html", { robots: textFile("<!doctype html><html></html>", "text/html") }));
    expect(spa.status).toBe("warn");
    expect(spa.summary).toContain("HTML page");
  });
  it("passes a normal robots.txt", () => {
    expect(checkRobots(ctx("good-site.html", { robots: textFile("User-agent: *\nAllow: /") })).status).toBe("pass");
  });
});

describe("sitemap.xml", () => {
  const xml = '<?xml version="1.0"?><urlset><url><loc>https://a/</loc></url><url><loc>https://a/b</loc></url></urlset>';
  it("passes and counts URLs", () => {
    const r = checkSitemap(ctx("good-site.html", { sitemap: textFile(xml, "application/xml") }));
    expect(r.status).toBe("pass");
    expect(r.summary).toContain("2 URLs");
  });
  it("warns when empty", () => {
    expect(checkSitemap(ctx("good-site.html", { sitemap: textFile("<urlset></urlset>", "application/xml") })).status).toBe("warn");
  });
  it("fails when missing or replaced by the SPA page", () => {
    expect(checkSitemap(ctx("good-site.html")).status).toBe("fail");
    expect(checkSitemap(ctx("good-site.html", { sitemap: textFile("<!DOCTYPE html>", "text/html") })).status).toBe("fail");
  });
});

describe("runSeoChecks", () => {
  it("returns every SEO check with a unique id", () => {
    const results = runSeoChecks(ctx("good-site.html"));
    expect(results).toHaveLength(13);
    expect(new Set(results.map((r) => r.id)).size).toBe(13);
    for (const r of results) {
      expect(r.category).toBe("seo");
      if (r.status !== "pass") expect(r.fix.length).toBeGreaterThan(0);
    }
  });
});
