import { describe, expect, it } from "vitest";
import { MIN_SCORE_DROP, compareScans, isDue, shouldAlert, type ScanSnapshot } from "@/lib/monitor/compare";
import { alertEmail } from "@/lib/monitor/alert-email";
import { badgeSvg, earnsBadge } from "@/lib/badge";
import { bucketByDay } from "@/lib/admin-stats";
import type { CheckResult } from "@/lib/scanner/types";

function secret(id: string, evidence: string[], status: CheckResult["status"] = "fail"): CheckResult {
  return {
    id,
    category: "secrets",
    title: `Exposed ${id}`,
    status,
    severity: "critical",
    weight: 0,
    summary: "",
    why: "",
    fix: [],
    evidence,
  };
}

const snap = (seo: number, sec: number, checks: CheckResult[] = []): ScanSnapshot => ({ seoScore: seo, securityScore: sec, checks });

describe("compareScans", () => {
  it("stays quiet when nothing got worse", () => {
    const c = compareScans(snap(80, 70), snap(82, 70));
    expect(shouldAlert(c)).toBe(false);
  });

  it(`flags a drop of ${MIN_SCORE_DROP} or more points`, () => {
    expect(compareScans(snap(80, 70), snap(80, 70 - MIN_SCORE_DROP)).scoreDrops).toEqual([{ label: "Security", from: 70, to: 65 }]);
  });

  it("ignores a small wobble inside the same grade", () => {
    expect(shouldAlert(compareScans(snap(85, 70), snap(82, 68)))).toBe(false);
  });

  it("flags even a 1 point drop that lowers the grade", () => {
    expect(compareScans(snap(90, 70), snap(89, 70)).scoreDrops).toEqual([{ label: "SEO", from: 90, to: 89 }]);
  });

  it("flags a secret that wasn't exposed last week", () => {
    const c = compareScans(snap(80, 70, [secret("stripe", [], "pass")]), snap(80, 70, [secret("stripe", ["sk_liv...abcd"])]));
    expect(c.newSecrets.map((s) => s.id)).toEqual(["stripe"]);
  });

  it("flags a second key of a type that was already exposed", () => {
    const before = snap(30, 20, [secret("openai", ["sk-abc...1111"])]);
    const after = snap(30, 20, [secret("openai", ["sk-abc...1111", "sk-def...2222"])]);
    expect(compareScans(before, after).newSecrets).toHaveLength(1);
  });

  it("doesn't email again about the same exposed key", () => {
    const s = [secret("openai", ["sk-abc...1111"])];
    expect(shouldAlert(compareScans(snap(30, 20, s), snap(30, 20, s)))).toBe(false);
  });
});

describe("isDue", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("is due when never run", () => expect(isDue(null, now)).toBe(true));
  it("is not due after 6 days", () => expect(isDue("2026-12-04T12:00:00Z", now)).toBe(false));
  it("is due after a week, with an hour of slack", () => expect(isDue("2026-12-03T13:00:00Z", now)).toBe(true));
});

describe("alertEmail", () => {
  const changes = {
    scoreDrops: [{ label: "SEO" as const, from: 82, to: 61 }],
    newSecrets: [secret("supabase-service-role", ["eyJhbG...xY9z"])],
  };
  const mail = alertEmail({ host: "shop.example", reportUrl: "https://v.example/report/1", dashboardUrl: "https://v.example/dashboard", changes });

  it("leads with the exposed key", () => {
    expect(mail.subject).toBe("Action needed: a secret key is exposed on shop.example");
    expect(mail.text).toContain("SEO score dropped from 82 to 61");
    expect(mail.text).toContain("https://v.example/report/1");
  });

  it("never puts key evidence in the email, not even masked", () => {
    expect(mail.text).not.toContain("eyJhbG");
    expect(mail.html).not.toContain("eyJhbG");
  });

  it("escapes HTML from the scanned site", () => {
    const m = alertEmail({ host: "<b>x</b>", reportUrl: "r", dashboardUrl: "d", changes });
    expect(m.html).not.toContain("<b>x</b>");
  });

  it("names the score in the subject when no key leaked", () => {
    const m = alertEmail({ host: "a.example", reportUrl: "r", dashboardUrl: "d", changes: { scoreDrops: changes.scoreDrops, newSecrets: [] } });
    expect(m.subject).toBe("a.example: your SEO score dropped");
  });
});

describe("badge", () => {
  it.each([
    ["A", "A", true],
    ["B", "A", true],
    ["A", "C", false],
    ["F", "B", false],
  ] as const)("SEO %s, security %s -> %s", (seo, sec, ok) => {
    expect(earnsBadge(seo, sec)).toBe(ok);
  });

  it("draws both grades and a readable label", () => {
    const svg = badgeSvg("A", "B");
    expect(svg).toContain("Passed by Verisite");
    expect(svg).toContain("SEO A · Security B");
    expect(svg).toContain('role="img"');
    expect(svg).not.toContain("<script");
  });
});

describe("bucketByDay", () => {
  it("counts per UTC day, newest first, and drops anything older", () => {
    const rows = bucketByDay(
      { scans: ["2026-12-10T01:00:00Z", "2026-12-10T23:00:00Z", "2026-12-09T05:00:00Z", "2026-01-01T00:00:00Z"], unlocks: ["2026-12-09T10:00:00Z"], clicks: [] },
      new Date("2026-12-10T12:00:00Z"),
      3,
    );
    expect(rows).toEqual([
      { day: "2026-12-10", scans: 2, unlocks: 0, clicks: 0 },
      { day: "2026-12-09", scans: 1, unlocks: 1, clicks: 0 },
      { day: "2026-12-08", scans: 0, unlocks: 0, clicks: 0 },
    ]);
  });
});
