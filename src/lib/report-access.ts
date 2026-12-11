import { sortBySeriousness } from "./scanner/scoring";
import type { CheckResult, ScanReport } from "./scanner/types";

export const FREE_PROBLEMS = 3;

const isProblem = (c: CheckResult) => c.status === "fail" || c.status === "warn";
const isCriticalSecret = (c: CheckResult) => c.category === "secrets" && c.status === "fail" && c.severity === "critical";

/**
 * Problems a free report shows in full: the 3 most serious, plus every exposed critical secret.
 * A leaked secret key lets anyone read or wipe the owner's data today, so how to rotate it is
 * never behind the paywall, even when a site has more than 3 of them.
 */
export function freeProblemIds(checks: CheckResult[]): Set<string> {
  const ids = new Set(sortBySeriousness(checks).filter(isProblem).slice(0, FREE_PROBLEMS).map((c) => c.id));
  for (const c of checks) if (isCriticalSecret(c)) ids.add(c.id);
  return ids;
}

export interface ReportAccess {
  unlocked: boolean;
  /** Problems shown as locked rows. Their details have been removed from the report. */
  lockedIds: Set<string>;
}

/**
 * Returns the report as the viewer may see it. For a free view, locked problems keep only what the
 * locked row shows (title, status, category for counts) and lose their summary, explanation,
 * evidence and fix steps here on the server, so nothing hidden is sent to the browser.
 */
export function reportForViewer(report: ScanReport, unlocked: boolean): { report: ScanReport; access: ReportAccess } {
  if (unlocked) return { report, access: { unlocked: true, lockedIds: new Set() } };

  const free = freeProblemIds(report.checks);
  const lockedIds = new Set(report.checks.filter((c) => isProblem(c) && !free.has(c.id)).map((c) => c.id));
  const checks = report.checks.map((c) =>
    lockedIds.has(c.id) ? { ...c, summary: "", why: "", fix: [], evidence: undefined } : c,
  );
  return { report: { ...report, checks }, access: { unlocked: false, lockedIds } };
}
