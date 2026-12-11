import { describe, expect, it } from "vitest";
import { detectPlatform } from "@/lib/scanner/platform";
import { computeScores, gradeFor, scoreChecks, sortBySeriousness } from "@/lib/scanner/scoring";
import type { CheckResult } from "@/lib/scanner/types";
import { readFixture } from "./helpers/fixtures";

describe("detectPlatform", () => {
  it("detects Lovable + Vite from the HTML", () => {
    const p = detectPlatform({
      finalUrl: "https://invoice-buddy.lovable.app/",
      html: readFixture("lovable-shell.html"),
      headers: {},
      scriptUrls: ["https://invoice-buddy.lovable.app/assets/index-DkT3s9xQ.js"],
    });
    expect(p.builder).toBe("Lovable");
    expect(p.framework).toBe("Vite + React");
    expect(p.label).toBe("Lovable, Vite + React");
  });

  it("detects Next.js on Vercel", () => {
    const p = detectPlatform({
      finalUrl: "https://invoicebuddy.example/",
      html: readFixture("good-site.html"),
      headers: { "x-vercel-id": "iad1::abc", server: "Vercel" },
      scriptUrls: [],
    });
    expect(p.framework).toBe("Next.js");
    expect(p.host).toBe("Vercel");
    expect(p.label).toBe("Next.js, hosted on Vercel");
  });

  it.each([
    ["https://x.bolt.host/", "Bolt"],
    ["https://x.replit.app/", "Replit"],
    ["https://x.base44.app/", "Base44"],
  ])("detects the builder from the hostname %s", (url, builder) => {
    expect(detectPlatform({ finalUrl: url, html: "<html></html>", headers: {}, scriptUrls: [] }).builder).toBe(builder);
  });

  it("detects Netlify from headers", () => {
    const p = detectPlatform({ finalUrl: "https://a.example/", html: "", headers: { "x-nf-request-id": "1" }, scriptUrls: [] });
    expect(p.host).toBe("Netlify");
  });

  it("says Unknown when there are no signals", () => {
    expect(detectPlatform({ finalUrl: "https://a.example/", html: "<p>hi</p>", headers: {}, scriptUrls: [] }).label).toBe("Unknown");
  });
});

function check(partial: Partial<CheckResult>): CheckResult {
  return {
    id: Math.random().toString(36),
    category: "seo",
    title: "t",
    status: "pass",
    severity: "low",
    weight: 10,
    summary: "",
    why: "",
    fix: [],
    ...partial,
  };
}

describe("scoring", () => {
  it("pass = full, warn = half, fail = 0", () => {
    expect(scoreChecks([check({ status: "pass" }), check({ status: "warn" }), check({ status: "fail" }), check({ status: "fail" })])).toBe(38);
  });

  it("respects weights and ignores info checks", () => {
    expect(scoreChecks([check({ status: "pass", weight: 30 }), check({ status: "fail", weight: 10 }), check({ status: "info", weight: 50 })])).toBe(75);
  });

  it("caps Security at 20 when a critical secret is found", () => {
    const checks = [
      ...Array.from({ length: 10 }, () => check({ category: "security", status: "pass", weight: 10 })),
      check({ category: "secrets", status: "fail", severity: "critical", weight: 25 }),
    ];
    const { securityScore } = computeScores(checks);
    expect(securityScore).toBe(20);
  });

  it("doesn't cap for a non-critical secret warning", () => {
    const checks = [
      check({ category: "security", status: "pass", weight: 95 }),
      check({ category: "secrets", status: "warn", severity: "medium", weight: 5 }),
    ];
    expect(computeScores(checks).securityScore).toBeGreaterThan(90);
  });

  it("grades on the A/B/C/D/F scale", () => {
    expect([100, 90, 89, 75, 74, 60, 59, 40, 39, 0].map(gradeFor)).toEqual(["A", "A", "B", "B", "C", "C", "D", "D", "F", "F"]);
  });

  it("sorts fails before warns, then by severity", () => {
    const sorted = sortBySeriousness([
      check({ id: "warn-high", status: "warn", severity: "high" }),
      check({ id: "pass", status: "pass", severity: "critical" }),
      check({ id: "fail-low", status: "fail", severity: "low" }),
      check({ id: "fail-critical", status: "fail", severity: "critical" }),
    ]);
    expect(sorted.map((c) => c.id)).toEqual(["fail-critical", "fail-low", "warn-high", "pass"]);
  });
});
