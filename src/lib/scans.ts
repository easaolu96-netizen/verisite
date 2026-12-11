import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { gradeFor } from "./scanner/scoring";
import type { CheckResult, PlatformInfo, ScanReport } from "./scanner/types";

/** What goes in the scans.results jsonb column. Secrets in here are already masked. */
interface StoredResults {
  checks: CheckResult[];
  platform: PlatformInfo;
  jsFilesScanned: number;
  scannedAt: string;
}

export interface StoredScan extends ScanReport {
  id: string;
  isUnlocked: boolean;
  createdAt: string;
  /** The account that ran the scan, or null for a logged-out scan. */
  userId: string | null;
}

export async function saveScan(report: ScanReport, userId: string | null = null): Promise<string> {
  const results: StoredResults = {
    checks: report.checks,
    platform: report.platform,
    jsFilesScanned: report.jsFilesScanned,
    scannedAt: report.scannedAt,
  };
  const { data, error } = await supabaseAdmin()
    .from("scans")
    .insert({
      user_id: userId,
      url: report.url,
      final_url: report.finalUrl,
      platform: report.platform.label,
      seo_score: report.seoScore,
      security_score: report.securityScore,
      results,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save scan: ${error.message}`);
  // Usage counters for the admin dashboard. Reports get deleted by the cleanup, these stay.
  // A failed count must not fail the scan the user is waiting for.
  const counted = await supabaseAdmin().rpc("record_scan", { p_user: userId });
  if (counted.error) console.error("[scans] usage count failed", counted.error.message);
  return data.id as string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Looks a scan up by id. Having the id is what grants access to an anonymous scan. */
export async function getScan(id: string): Promise<StoredScan | null> {
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await supabaseAdmin().from("scans").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load scan: ${error.message}`);
  if (!data) return null;

  const results = data.results as StoredResults;
  return {
    id: data.id,
    url: data.url,
    finalUrl: data.final_url,
    platform: results.platform,
    checks: results.checks,
    seoScore: data.seo_score,
    securityScore: data.security_score,
    seoGrade: gradeFor(data.seo_score),
    securityGrade: gradeFor(data.security_score),
    jsFilesScanned: results.jsFilesScanned,
    scannedAt: results.scannedAt,
    isUnlocked: data.is_unlocked,
    createdAt: data.created_at,
    userId: data.user_id ?? null,
  };
}
