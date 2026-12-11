import { gradeFor } from "../scanner/scoring";
import type { CheckResult } from "../scanner/types";

/** What a rescan is compared on. A ScanReport fits this. */
export interface ScanSnapshot {
  seoScore: number;
  securityScore: number;
  checks: CheckResult[];
}

export interface ScoreDrop {
  label: "SEO" | "Security";
  from: number;
  to: number;
}

export interface ScanChanges {
  scoreDrops: ScoreDrop[];
  /** Exposed-secret checks that are failing now and weren't before, or that found more keys. */
  newSecrets: CheckResult[];
}

/**
 * A drop this small is usually noise (a slow response, a header that flickered), so it
 * doesn't send an email. A lower letter grade always does.
 */
export const MIN_SCORE_DROP = 5;

const failingSecrets = (checks: CheckResult[]) => checks.filter((c) => c.category === "secrets" && c.status === "fail");

export function compareScans(before: ScanSnapshot, after: ScanSnapshot): ScanChanges {
  const scoreDrops: ScoreDrop[] = [];
  for (const [label, from, to] of [
    ["SEO", before.seoScore, after.seoScore],
    ["Security", before.securityScore, after.securityScore],
  ] as const) {
    if (to < from && (from - to >= MIN_SCORE_DROP || gradeFor(to) !== gradeFor(from))) scoreDrops.push({ label, from, to });
  }

  const old = new Map(failingSecrets(before.checks).map((c) => [c.id, new Set(c.evidence ?? [])]));
  const newSecrets = failingSecrets(after.checks).filter((c) => {
    const seen = old.get(c.id);
    // Evidence holds the masked keys, so a key the old scan didn't have shows up as new evidence.
    return !seen || (c.evidence ?? []).some((e) => !seen.has(e));
  });

  return { scoreDrops, newSecrets };
}

export function shouldAlert(changes: ScanChanges): boolean {
  return changes.scoreDrops.length > 0 || changes.newSecrets.length > 0;
}

/** Weekly, with an hour of slack so a job that runs a few minutes early still picks the site up. */
export const RESCAN_EVERY_MS = 7 * 24 * 60 * 60 * 1000 - 60 * 60 * 1000;

export function isDue(lastRunAt: string | null, now = new Date()): boolean {
  return !lastRunAt || now.getTime() - new Date(lastRunAt).getTime() >= RESCAN_EVERY_MS;
}
