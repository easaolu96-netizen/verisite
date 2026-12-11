import "server-only";
import { activePlan } from "../pro";
import { supabaseAdmin } from "../supabase/admin";
import { isAdmin } from "../admin";
import { runScan } from "../scanner/run-scan";
import { getScan, saveScan } from "../scans";
import { SITE_URL } from "../site";
import { emailConfigured, sendEmail } from "../email/resend";
import { RESCAN_EVERY_MS, compareScans, shouldAlert } from "./compare";
import { alertEmail } from "./alert-email";

/**
 * A few sites per run. The job runs every hour, and a function only has so many seconds,
 * so small batches spread a week's rescans across the week instead of all at once.
 */
const BATCH = Math.max(1, Math.min(5, Number(process.env.MONITOR_BATCH) || 2));

export interface RescanResult {
  monitorId: string;
  outcome: "alerted" | "no_change" | "baseline" | "skipped_plan" | "scan_failed" | "email_failed";
}

export async function runDueRescans(now = new Date()): Promise<RescanResult[]> {
  const db = supabaseAdmin();
  const cutoff = new Date(now.getTime() - RESCAN_EVERY_MS).toISOString();
  const due = `last_run_at.is.null,last_run_at.lt.${cutoff}`;

  const { data: monitors, error } = await db
    .from("monitors")
    .select("id, user_id, url, last_scan_id")
    .or(due)
    .order("last_run_at", { ascending: true, nullsFirst: true })
    .limit(BATCH);
  if (error) throw new Error(`Could not load monitors: ${error.message}`);

  const results: RescanResult[] = [];
  for (const m of monitors ?? []) {
    // Claim it first, so two overlapping runs can't both rescan (and email about) the same site.
    const { data: claimed } = await db
      .from("monitors")
      .update({ last_run_at: now.toISOString() })
      .eq("id", m.id)
      .or(due)
      .select("id");
    if (!claimed?.length) continue;
    results.push({ monitorId: m.id, outcome: await rescanOne(m) });
  }
  return results;
}

async function rescanOne(m: { id: string; user_id: string; url: string; last_scan_id: string | null }): Promise<RescanResult["outcome"]> {
  const db = supabaseAdmin();

  // Weekly rescans are a Pro feature (and the owner's). A lapsed or disabled account keeps the monitor but stops scanning.
  const { data: owner } = await db.from("profiles").select("email, plan, pro_until, disabled").eq("id", m.user_id).maybeSingle();
  if (!owner || owner.disabled || (activePlan(owner.plan, owner.pro_until) !== "pro" && !isAdmin(owner.email))) return "skipped_plan";

  let scanId: string;
  let report;
  try {
    report = await runScan(m.url);
    scanId = await saveScan(report, m.user_id);
  } catch (err) {
    // The site may just be down this week. Try again next week rather than email about it.
    console.error(`[monitor] rescan failed for ${m.url}`, err);
    return "scan_failed";
  }

  const previous = m.last_scan_id ? await getScan(m.last_scan_id).catch(() => null) : null;
  await db.from("monitors").update({ last_scan_id: scanId }).eq("id", m.id);
  if (!previous) return "baseline";

  const changes = compareScans(previous, report);
  if (!shouldAlert(changes)) return "no_change";
  if (!owner.email || !emailConfigured()) {
    console.warn(`[monitor] ${m.url} changed but email isn't set up`);
    return "email_failed";
  }

  try {
    const host = new URL(report.finalUrl).hostname;
    await sendEmail({
      to: owner.email,
      ...alertEmail({ host, reportUrl: `${SITE_URL}/report/${scanId}`, dashboardUrl: `${SITE_URL}/dashboard`, changes }),
    });
    await db.from("monitors").update({ last_alert_at: new Date().toISOString() }).eq("id", m.id);
    return "alerted";
  } catch (err) {
    console.error(`[monitor] alert email failed for ${m.url}`, err);
    return "email_failed";
  }
}
