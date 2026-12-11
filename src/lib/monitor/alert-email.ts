import type { ScanChanges } from "./compare";

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/**
 * The alert email. Plain and short: what changed, and a link to the new report.
 * Only check titles go in it, never evidence, so not even a masked key is emailed.
 * Inline hex colours on purpose: email clients ignore our CSS variables and stylesheets.
 */
export function alertEmail(input: { host: string; reportUrl: string; dashboardUrl: string; changes: ScanChanges }) {
  const { host, reportUrl, dashboardUrl, changes } = input;
  const lines: string[] = [];
  for (const s of changes.newSecrets) lines.push(`New exposed key: ${s.title}`);
  for (const d of changes.scoreDrops) lines.push(`${d.label} score dropped from ${d.from} to ${d.to}`);

  const subject = changes.newSecrets.length
    ? `Action needed: a secret key is exposed on ${host}`
    : `${host}: your ${changes.scoreDrops.map((d) => d.label).join(" and ")} score dropped`;

  const text = [
    `This week's Verisite rescan of ${host} found:`,
    "",
    ...lines.map((l) => `- ${l}`),
    "",
    `See the report and how to fix it: ${reportUrl}`,
    "",
    `You get this because you watch ${host} on Verisite. Stop watching it from your dashboard: ${dashboardUrl}`,
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#ffffff;font-family:Arial,sans-serif;color:#111111;">
<div style="max-width:520px;">
<p style="font-size:16px;margin:0 0 12px;">This week's Verisite rescan of <strong>${esc(host)}</strong> found:</p>
<ul style="font-size:16px;margin:0 0 16px;padding-left:20px;">${lines.map((l) => `<li style="margin-bottom:6px;">${esc(l)}</li>`).join("")}</ul>
<p style="margin:0 0 24px;"><a href="${esc(reportUrl)}" style="display:inline-block;background:#111111;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold;">See the report and how to fix it</a></p>
<p style="font-size:13px;color:#555555;margin:0;">You get this because you watch ${esc(host)} on Verisite. <a href="${esc(dashboardUrl)}" style="color:#555555;">Stop watching it from your dashboard.</a></p>
</div></body></html>`;

  return { subject, text, html };
}
