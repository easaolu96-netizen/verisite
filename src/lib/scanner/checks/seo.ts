import type { CheerioAPI } from "cheerio";
import type { CheckResult, PlatformInfo } from "../types";
import { emptyShellFixSteps, headTagFixSteps, robotsFixSteps, sitemapFixSteps } from "../tips";
import { looksLikeHtml, type TextFile } from "./util";

export interface SeoContext {
  $: CheerioAPI;
  finalUrl: string;
  platform: PlatformInfo;
  robots: TextFile | null;
  sitemap: TextFile | null;
}

const ROOT_SELECTORS = "#root, #app, #__next, #__nuxt, #svelte";

/** Text a crawler that doesn't run JavaScript would actually read. */
export function visibleText($: CheerioAPI): string {
  const body = $("body").clone();
  body.find("script, style, noscript, template, svg, iframe").remove();
  return body.text().replace(/\s+/g, " ").trim();
}

export function runSeoChecks(ctx: SeoContext): CheckResult[] {
  return [
    checkEmptyShell(ctx),
    checkTitle(ctx),
    checkMetaDescription(ctx),
    checkH1(ctx),
    checkOpenGraph(ctx),
    checkTwitterCard(ctx),
    checkCanonical(ctx),
    checkRobots(ctx),
    checkSitemap(ctx),
    checkLang(ctx),
    checkViewport(ctx),
    checkImageAlt(ctx),
    checkFavicon(ctx),
  ];
}

export function checkEmptyShell({ $, platform }: SeoContext): CheckResult {
  const text = visibleText($);
  const hasRoot = $(ROOT_SELECTORS).length > 0;
  const base = {
    id: "seo-empty-shell",
    category: "seo" as const,
    title: "Page content in the HTML",
    weight: 25,
    why: "Google can render JavaScript, but it does so later and not always. Link previews on WhatsApp, X, LinkedIn and Facebook never run JavaScript. If your text only appears after JS runs, they see a blank page.",
  };

  if (text.length < 200 && hasRoot) {
    return {
      ...base,
      status: "fail",
      severity: "critical",
      summary: `Google and social media see an almost blank page because your content only loads with JavaScript. The raw HTML has only ${text.length} characters of text.`,
      fix: emptyShellFixSteps(platform),
      evidence: text ? [`Visible text in raw HTML: "${text.slice(0, 120)}"`] : ["No visible text in the raw HTML."],
    };
  }
  if (text.length < 200) {
    return {
      ...base,
      status: "warn",
      severity: "medium",
      summary: `The page has very little text in its HTML (${text.length} characters).`,
      fix: ["Add a short paragraph that says what the page is about, in plain HTML, so search engines have something to index."],
    };
  }
  return {
    ...base,
    status: "pass",
    severity: "critical",
    summary: `The raw HTML has ${text.length} characters of readable text, so crawlers can see your content.`,
    fix: [],
  };
}

export function checkTitle({ $, platform }: SeoContext): CheckResult {
  const title = $("head title").first().text().trim() || $("title").first().text().trim();
  const base = {
    id: "seo-title",
    category: "seo" as const,
    title: "Page title",
    weight: 10,
    why: "The title is the blue link in Google results and the tab name in the browser. Too short says nothing, too long gets cut off.",
  };
  const fixFor = (example: string) =>
    headTagFixSteps(platform, [`<title>${example}</title>`]).concat(
      "Aim for 10 to 60 characters: what the page is, then your brand name.",
    );

  if (!title) {
    return {
      ...base,
      status: "fail",
      severity: "high",
      summary: "The page has no <title> tag.",
      fix: fixFor("Invoice tracker for freelancers | YourApp"),
    };
  }
  if (title.length < 10 || title.length > 60) {
    return {
      ...base,
      status: "warn",
      severity: "medium",
      summary: `The title is ${title.length} characters long. Keep it between 10 and 60.`,
      fix: fixFor(title.length > 60 ? title.slice(0, 55).trim() : `${title} | what the app does`),
      evidence: [`Current title: "${title}"`],
    };
  }
  return { ...base, status: "pass", severity: "high", summary: `Title is ${title.length} characters: "${title}"`, fix: [] };
}

export function checkMetaDescription({ $, platform }: SeoContext): CheckResult {
  const desc = ($('meta[name="description" i]').attr("content") || "").trim();
  const base = {
    id: "seo-meta-description",
    category: "seo" as const,
    title: "Meta description",
    weight: 10,
    why: "This is the grey text under your link in Google. Without it, Google picks random text from the page, which for JavaScript apps is often nothing.",
  };
  const fix = headTagFixSteps(platform, [
    '<meta name="description" content="One or two sentences saying what the page offers and who it is for.">',
  ]).concat("Keep it between 50 and 160 characters.");

  if (!desc) {
    return { ...base, status: "fail", severity: "high", summary: "Missing meta description.", fix };
  }
  if (desc.length < 50 || desc.length > 160) {
    return {
      ...base,
      status: "warn",
      severity: "medium",
      summary: `The meta description is ${desc.length} characters. Keep it between 50 and 160.`,
      fix,
      evidence: [`Current: "${desc.slice(0, 200)}"`],
    };
  }
  return { ...base, status: "pass", severity: "high", summary: `Meta description is ${desc.length} characters.`, fix: [] };
}

export function checkH1({ $ }: SeoContext): CheckResult {
  const count = $("h1").length;
  const base = {
    id: "seo-h1",
    category: "seo" as const,
    title: "One main heading (h1)",
    weight: 8,
    why: "The h1 tells search engines what the page is mainly about. One clear h1 per page is the convention.",
  };
  if (count === 0) {
    return {
      ...base,
      status: "fail",
      severity: "medium",
      summary: "No <h1> in the raw HTML.",
      fix: [
        "Make the main headline of the page an <h1> (not a styled <div> or <p>).",
        "If the headline is rendered by JavaScript, fix the \"Page content in the HTML\" issue first, which also fixes this.",
      ],
    };
  }
  if (count > 1) {
    return {
      ...base,
      status: "warn",
      severity: "low",
      summary: `Found ${count} <h1> tags. Use one.`,
      fix: ["Keep the main page headline as <h1>.", "Change the other h1 tags to <h2> or <h3>. Style them with CSS if they need to look big."],
      evidence: $("h1")
        .slice(0, 5)
        .map((_, el) => `h1: "${$(el).text().trim().slice(0, 80)}"`)
        .get(),
    };
  }
  return { ...base, status: "pass", severity: "medium", summary: `One h1: "${$("h1").first().text().trim().slice(0, 80)}"`, fix: [] };
}

export function checkOpenGraph({ $, platform }: SeoContext): CheckResult {
  const wanted = ["og:title", "og:description", "og:image"];
  const missing = wanted.filter((p) => !($(`meta[property="${p}"]`).attr("content") || "").trim());
  const base = {
    id: "seo-open-graph",
    category: "seo" as const,
    title: "Open Graph tags (link previews)",
    weight: 8,
    why: "When someone shares your link on WhatsApp, LinkedIn or Facebook, these tags set the title, text and image of the preview card. Without them the preview is blank or wrong.",
  };
  if (missing.length === 0) {
    return { ...base, status: "pass", severity: "medium", summary: "og:title, og:description and og:image are all set.", fix: [] };
  }
  const tags = [
    '<meta property="og:title" content="Your page title">',
    '<meta property="og:description" content="One sentence about the page.">',
    '<meta property="og:image" content="https://yourdomain.com/og-image.png">',
  ].filter((t) => missing.some((m) => t.includes(`"${m}"`)));
  return {
    ...base,
    status: missing.length === wanted.length ? "fail" : "warn",
    severity: "medium",
    summary: `Missing: ${missing.join(", ")}.`,
    fix: headTagFixSteps(platform, tags).concat(
      "Make og:image a full https:// URL to a 1200 x 630 px image.",
      "Check the result at opengraph.xyz.",
    ),
  };
}

export function checkTwitterCard({ $, platform }: SeoContext): CheckResult {
  const card = ($('meta[name="twitter:card"]').attr("content") || $('meta[property="twitter:card"]').attr("content") || "").trim();
  const base = {
    id: "seo-twitter-card",
    category: "seo" as const,
    title: "Twitter / X card",
    weight: 4,
    why: "X uses the twitter:card tag to decide whether your link shows a large image preview or a plain link.",
  };
  if (card) return { ...base, status: "pass", severity: "low", summary: `twitter:card is "${card}".`, fix: [] };
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: "No twitter:card tag.",
    fix: headTagFixSteps(platform, ['<meta name="twitter:card" content="summary_large_image">']).concat(
      "X falls back to your og:title, og:description and og:image, so set those too.",
    ),
  };
}

export function checkCanonical({ $, platform, finalUrl }: SeoContext): CheckResult {
  const href = ($('link[rel="canonical" i]').attr("href") || "").trim();
  const base = {
    id: "seo-canonical",
    category: "seo" as const,
    title: "Canonical tag",
    weight: 6,
    why: "If the same page is reachable at several addresses (with and without www, your .lovable.app or .netlify.app address and your own domain), the canonical tag tells Google which one to rank.",
  };
  if (href) return { ...base, status: "pass", severity: "low", summary: `Canonical URL: ${href}`, fix: [] };
  const origin = new URL(finalUrl).origin;
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: "No canonical tag.",
    fix: headTagFixSteps(platform, [`<link rel="canonical" href="${origin}/">`]).concat(
      "Use your own domain in the canonical URL, not the builder's default address.",
    ),
  };
}

export function checkRobots({ robots, platform, finalUrl }: SeoContext): CheckResult {
  const origin = new URL(finalUrl).origin;
  const base = {
    id: "seo-robots",
    category: "seo" as const,
    title: "robots.txt",
    weight: 8,
    why: "robots.txt tells search engines what they may crawl and where your sitemap is. A wrong line here can hide your whole site from Google.",
  };

  if (!robots || robots.status !== 200 || looksLikeHtml(robots)) {
    const spaFallback = robots?.status === 200 && looksLikeHtml(robots);
    return {
      ...base,
      status: "warn",
      severity: "low",
      summary: spaFallback
        ? "/robots.txt returns your app's HTML page instead of a robots file."
        : "No robots.txt found.",
      fix: robotsFixSteps(platform, origin),
    };
  }

  if (blocksWholeSite(robots.body)) {
    return {
      ...base,
      status: "fail",
      severity: "critical",
      summary: "robots.txt blocks the whole site (Disallow: / for all crawlers). Google won't index any page.",
      fix: [
        "Open robots.txt and remove the line \"Disallow: /\" under \"User-agent: *\".",
        "Replace it with \"Allow: /\".",
        "Builders sometimes add this to preview deployments. Make sure the production version allows crawling.",
      ],
      evidence: ["User-agent: *", "Disallow: /"],
    };
  }
  return { ...base, status: "pass", severity: "low", summary: "robots.txt exists and allows crawling.", fix: [] };
}

/** True when the `User-agent: *` group has a bare `Disallow: /`. */
export function blocksWholeSite(robotsTxt: string): boolean {
  const lines = robotsTxt.split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim());
  let inStarGroup = false;
  let lastWasAgent = false;
  for (const line of lines) {
    if (!line) continue;
    const [rawKey, ...rest] = line.split(":");
    const key = rawKey.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") {
      // Consecutive user-agent lines share one group.
      inStarGroup = lastWasAgent ? inStarGroup || value === "*" : value === "*";
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (inStarGroup && key === "disallow" && value === "/") return true;
  }
  return false;
}

export function checkSitemap({ sitemap, platform, finalUrl }: SeoContext): CheckResult {
  const origin = new URL(finalUrl).origin;
  const base = {
    id: "seo-sitemap",
    category: "seo" as const,
    title: "sitemap.xml",
    weight: 8,
    why: "A sitemap lists your pages so Google finds them without having to follow links. For JavaScript apps, where links may not be in the HTML, this matters even more.",
  };
  if (!sitemap || sitemap.status !== 200 || looksLikeHtml(sitemap)) {
    return {
      ...base,
      status: "fail",
      severity: "medium",
      summary:
        sitemap?.status === 200 && looksLikeHtml(sitemap)
          ? "/sitemap.xml returns your app's HTML page instead of a sitemap."
          : "No sitemap.xml found.",
      fix: sitemapFixSteps(platform, origin),
    };
  }
  const urlCount = (sitemap.body.match(/<loc>/gi) || []).length;
  if (urlCount === 0) {
    return {
      ...base,
      status: "warn",
      severity: "medium",
      summary: "sitemap.xml exists but lists no URLs.",
      fix: sitemapFixSteps(platform, origin),
    };
  }
  return { ...base, status: "pass", severity: "medium", summary: `sitemap.xml lists ${urlCount} URL${urlCount === 1 ? "" : "s"}.`, fix: [] };
}

export function checkLang({ $ }: SeoContext): CheckResult {
  const lang = ($("html").attr("lang") || "").trim();
  const base = {
    id: "seo-lang",
    category: "seo" as const,
    title: "Page language (html lang)",
    weight: 4,
    why: "The lang attribute tells search engines and screen readers which language the page is in.",
  };
  if (lang) return { ...base, status: "pass", severity: "low", summary: `Language set to "${lang}".`, fix: [] };
  return {
    ...base,
    status: "fail",
    severity: "low",
    summary: "The <html> tag has no lang attribute.",
    fix: ['Change the opening tag to <html lang="en"> (or your language code).', "In Next.js this is the <html> tag in app/layout.tsx. In Vite apps it's in index.html."],
  };
}

export function checkViewport({ $, platform }: SeoContext): CheckResult {
  const content = ($('meta[name="viewport" i]').attr("content") || "").toLowerCase();
  const base = {
    id: "seo-viewport",
    category: "seo" as const,
    title: "Mobile viewport tag",
    weight: 6,
    why: "Without it, phones show a zoomed-out desktop version of the page, and Google ranks pages that aren't mobile-friendly lower.",
  };
  if (content.includes("width=device-width")) {
    return { ...base, status: "pass", severity: "high", summary: "Viewport tag is set for mobile.", fix: [] };
  }
  return {
    ...base,
    status: "fail",
    severity: "high",
    summary: content ? `Viewport tag doesn't include width=device-width ("${content}").` : "No viewport meta tag.",
    fix: platform.framework === "Next.js"
      ? ["Next.js adds this by default. Check you haven't overridden the viewport export in app/layout.tsx."]
      : headTagFixSteps(platform, ['<meta name="viewport" content="width=device-width, initial-scale=1">']),
  };
}

export function checkImageAlt({ $ }: SeoContext): CheckResult {
  const imgs = $("img");
  // alt="" is valid for decorative images, so only a missing attribute counts.
  const missing = imgs.filter((_, el) => $(el).attr("alt") === undefined);
  const base = {
    id: "seo-img-alt",
    category: "seo" as const,
    title: "Image alt text",
    weight: 5,
    why: "Alt text is how Google Images and screen readers understand your images.",
  };
  if (imgs.length === 0) {
    return { ...base, status: "pass", severity: "low", summary: "No images in the raw HTML to check.", fix: [] };
  }
  if (missing.length === 0) {
    return { ...base, status: "pass", severity: "low", summary: `All ${imgs.length} images have an alt attribute.`, fix: [] };
  }
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: `${missing.length} of ${imgs.length} images have no alt attribute.`,
    fix: [
      'Add alt="short description of the image" to each <img>.',
      'For purely decorative images use alt="" so screen readers skip them.',
    ],
    evidence: missing
      .slice(0, 5)
      .map((_, el) => `<img src="${($(el).attr("src") || "").slice(0, 100)}">`)
      .get(),
  };
}

export function checkFavicon({ $, platform }: SeoContext): CheckResult {
  const icon = $('link[rel~="icon" i], link[rel="shortcut icon" i], link[rel="apple-touch-icon" i]').first();
  const base = {
    id: "seo-favicon",
    category: "seo" as const,
    title: "Favicon",
    weight: 3,
    why: "Google shows your favicon next to your result on mobile. A missing one shows a generic globe and looks unfinished.",
  };
  if (icon.length) return { ...base, status: "pass", severity: "low", summary: `Favicon: ${icon.attr("href")}`, fix: [] };
  return {
    ...base,
    status: "warn",
    severity: "low",
    summary: "No favicon link in the HTML.",
    fix: platform.framework === "Next.js"
      ? ["Put a favicon.ico or icon.png in the app/ folder. Next.js adds the link tag for you."]
      : ["Put favicon.png (at least 48 x 48 px) in the public/ folder.", 'Add to index.html <head>: <link rel="icon" href="/favicon.png">'],
  };
}
