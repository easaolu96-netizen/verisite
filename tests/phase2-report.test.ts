import { describe, expect, it } from "vitest";
import { FREE_PROBLEMS, freeProblemIds, reportForViewer } from "@/lib/report-access";
import { whatsappFixUrl } from "@/lib/whatsapp";
import { buildFixPrompt } from "@/lib/fix-prompt";
import type { CheckResult, ScanReport } from "@/lib/scanner/types";

function check(id: string, over: Partial<CheckResult> = {}): CheckResult {
  return {
    id,
    category: "seo",
    title: `Title ${id}`,
    status: "fail",
    severity: "medium",
    weight: 5,
    summary: `Summary ${id}`,
    why: `Why ${id}`,
    fix: [`Fix ${id}`],
    evidence: [`Evidence ${id}`],
    ...over,
  };
}

function report(checks: CheckResult[]): ScanReport {
  return {
    url: "https://my-bakery.lovable.app",
    finalUrl: "https://my-bakery.lovable.app/",
    platform: { builder: "Lovable", framework: "Vite + React", host: null, label: "Lovable, Vite + React" },
    checks,
    seoScore: 40,
    securityScore: 30,
    seoGrade: "D",
    securityGrade: "F",
    jsFilesScanned: 1,
    scannedAt: "2026-12-09T10:00:00Z",
  };
}

describe("free view", () => {
  const checks = [
    check("a", { severity: "high" }),
    check("b", { severity: "high" }),
    check("c", { status: "warn" }),
    check("d", { status: "warn", severity: "low" }),
    check("e", { status: "fail", severity: "low" }),
    check("passed", { status: "pass", fix: [] }),
    check("note", { status: "info", severity: "info", fix: [] }),
  ];

  it(`shows the ${FREE_PROBLEMS} most serious problems in full`, () => {
    expect([...freeProblemIds(checks)].sort()).toEqual(["a", "b", "e"]);
  });

  it("removes every detail of locked problems before the page renders", () => {
    const { report: r, access } = reportForViewer(report(checks), false);
    expect([...access.lockedIds].sort()).toEqual(["c", "d"]);
    for (const id of ["c", "d"]) {
      const locked = r.checks.find((c) => c.id === id)!;
      expect(locked.title).toBe(`Title ${id}`);
      expect(locked.summary).toBe("");
      expect(locked.why).toBe("");
      expect(locked.fix).toEqual([]);
      expect(locked.evidence).toBeUndefined();
      // Nothing of it left anywhere in what gets rendered.
      expect(JSON.stringify(r)).not.toContain(`Fix ${id}`);
      expect(JSON.stringify(r)).not.toContain(`Evidence ${id}`);
    }
  });

  it("never locks passed or info checks", () => {
    const { access } = reportForViewer(report(checks), false);
    expect(access.lockedIds.has("passed")).toBe(false);
    expect(access.lockedIds.has("note")).toBe(false);
  });

  it("always shows exposed critical secrets in full, even past the first 3", () => {
    const many = [
      check("s1", { category: "secrets", severity: "critical" }),
      check("s2", { category: "secrets", severity: "critical" }),
      check("s3", { category: "secrets", severity: "critical" }),
      check("s4", { category: "secrets", severity: "critical" }),
      check("x", { severity: "high" }),
    ];
    const { access } = reportForViewer(report(many), false);
    expect(access.lockedIds.has("s4")).toBe(false);
    expect([...access.lockedIds]).toEqual(["x"]);
  });

  it("leaves an unlocked report untouched", () => {
    const original = report(checks);
    const { report: r, access } = reportForViewer(original, true);
    expect(r).toBe(original);
    expect(access.lockedIds.size).toBe(0);
  });
});

describe("whatsappFixUrl", () => {
  it("opens a DM with the report message already typed", () => {
    const url = new URL(
      whatsappFixUrl({ siteUrl: "https://my-bakery.lovable.app/", reportUrl: "https://verisite.example/report/abc", number: "2348139688707" }),
    );
    expect(url.origin + url.pathname).toBe("https://wa.me/2348139688707");
    expect(url.searchParams.get("text")).toBe(
      "Hi, I scanned https://my-bakery.lovable.app/ on Verisite and I'd like you to fix the issues. Report: https://verisite.example/report/abc",
    );
  });

  it("names the check when the button is next to one", () => {
    const url = new URL(
      whatsappFixUrl({ siteUrl: "https://a.example/", reportUrl: "https://v.example/report/1", checkTitle: "Missing meta description & more", number: "1" }),
    );
    expect(url.searchParams.get("text")).toBe(
      "Hi, I scanned https://a.example/ on Verisite and I'd like you to fix this issue: Missing meta description & more. Report: https://v.example/report/1",
    );
    // The & in the title must not break the query string.
    expect(url.search).toContain("%26");
  });
});

describe("buildFixPrompt", () => {
  it("includes the problem, evidence and numbered steps for the user's builder", () => {
    const prompt = buildFixPrompt(check("meta", { title: "Missing meta description", fix: ["Open index.html", "Add the tag"] }), report([]));
    expect(prompt).toContain("Fix this problem in my Lovable app (https://my-bakery.lovable.app/).");
    expect(prompt).toContain("Problem: Missing meta description");
    expect(prompt).toContain("- Evidence meta");
    expect(prompt).toContain("1. Open index.html\n2. Add the tag");
    expect(prompt).toContain("anything I have to do myself");
  });

  it("works when the builder is unknown", () => {
    const r = report([]);
    r.platform = { builder: null, framework: null, host: null, label: "Unknown" };
    expect(buildFixPrompt(check("x"), r)).toContain("in my web app");
  });

  it("uses no em dashes", () => {
    expect(buildFixPrompt(check("x"), report([]))).not.toContain("—");
  });
});
