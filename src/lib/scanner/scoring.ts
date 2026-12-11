import type { CheckResult, Grade } from "./types";

/** Score capped here when any critical secret or exposed .env file is found. */
export const CRITICAL_SECURITY_CAP = 20;

/**
 * pass = full weight, warn = half, fail = 0. Info checks and zero-weight checks don't count.
 * Returns 100 when there's nothing to score, so an empty category doesn't read as a failure.
 */
export function scoreChecks(checks: CheckResult[]): number {
  const scored = checks.filter((c) => c.status !== "info" && c.weight > 0);
  const total = scored.reduce((sum, c) => sum + c.weight, 0);
  if (total === 0) return 100;
  const earned = scored.reduce((sum, c) => {
    if (c.status === "pass") return sum + c.weight;
    if (c.status === "warn") return sum + c.weight / 2;
    return sum;
  }, 0);
  return Math.round((earned / total) * 100);
}

export function hasCriticalSecret(checks: CheckResult[]): boolean {
  return checks.some(
    (c) =>
      c.status === "fail" &&
      c.severity === "critical" &&
      (c.category === "secrets" || c.id === "sec-sensitive-files"),
  );
}

export function computeScores(checks: CheckResult[]): { seoScore: number; securityScore: number } {
  const seoScore = scoreChecks(checks.filter((c) => c.category === "seo"));
  let securityScore = scoreChecks(checks.filter((c) => c.category === "security" || c.category === "secrets"));
  if (hasCriticalSecret(checks)) securityScore = Math.min(securityScore, CRITICAL_SECURITY_CAP);
  return { seoScore, securityScore };
}

export function gradeFor(score: number): Grade {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

const SEVERITY_RANK = { critical: 0, high: 1, medium: 2, low: 3, info: 4 } as const;
const STATUS_RANK = { fail: 0, warn: 1, info: 2, pass: 3 } as const;

/** Most serious first: fails before warns, then by severity, then by weight. */
export function sortBySeriousness(checks: CheckResult[]): CheckResult[] {
  return [...checks].sort(
    (a, b) =>
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      b.weight - a.weight,
  );
}
