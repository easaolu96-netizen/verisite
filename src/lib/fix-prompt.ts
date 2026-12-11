import type { CheckResult, ScanReport } from "./scanner/types";

/**
 * A prompt the user pastes into Lovable, Bolt or Cursor to fix one problem.
 * It carries the evidence and our steps so the AI doesn't have to guess, and it asks for
 * a list of anything the person must do by hand, because an AI builder can't rotate a key
 * in someone's Supabase or Stripe dashboard.
 */
export function buildFixPrompt(check: CheckResult, report: Pick<ScanReport, "finalUrl" | "platform">): string {
  const app = report.platform.builder ? `my ${report.platform.builder} app` : "my web app";
  const lines: string[] = [
    `Fix this problem in ${app} (${report.finalUrl}). A Verisite scan found it.`,
    "",
    `Problem: ${check.title}`,
    `What the scan found: ${check.summary}`,
  ];
  if (check.why) lines.push(`Why it matters: ${check.why}`);
  if (check.evidence?.length) {
    lines.push("", "Details from the scan:", ...check.evidence.map((e) => `- ${e}`));
  }
  if (check.fix.length) {
    lines.push("", "Steps to fix:", ...check.fix.map((step, i) => `${i + 1}. ${step}`));
  }
  lines.push(
    "",
    "Change only what this fix needs. When you're done, tell me what you changed, and list anything I have to do myself outside the code (for example rotating a key in a dashboard).",
  );
  return lines.join("\n");
}
