import "server-only";
import { activePlan } from "./pro";
import { supabaseServer } from "./supabase/server";

export type Plan = "free" | "pro";

export interface ScanSummary {
  id: string;
  url: string;
  finalUrl: string;
  platform: string | null;
  seoScore: number;
  securityScore: number;
  createdAt: string;
}

// Reads go through the user's own session so Row Level Security, not this code, limits them to their rows.

export interface MonitorSummary {
  id: string;
  url: string;
  lastScanId: string | null;
  lastRunAt: string | null;
  lastAlertAt: string | null;
}

export async function listMyMonitors(): Promise<MonitorSummary[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("monitors")
    .select("id, url, last_scan_id, last_run_at, last_alert_at")
    .order("created_at", { ascending: true });
  // Table missing (migration 0004 not run yet): show no watched sites rather than break the dashboard.
  if (error) {
    console.error("[dashboard] monitors", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    url: r.url,
    lastScanId: r.last_scan_id,
    lastRunAt: r.last_run_at,
    lastAlertAt: r.last_alert_at,
  }));
}

export async function listMyScans(limit = 50): Promise<ScanSummary[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("scans")
    .select("id, url, final_url, platform, seo_score, security_score, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load your scans: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    url: r.url,
    finalUrl: r.final_url,
    platform: r.platform,
    seoScore: r.seo_score,
    securityScore: r.security_score,
    createdAt: r.created_at,
  }));
}

export interface Billing {
  plan: Plan;
  /** When the current 30 days of Pro end. Only set while Pro is on. */
  proUntil: string | null;
}

export async function getMyBilling(userId: string): Promise<Billing> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from("profiles")
    .select("plan, pro_until")
    .eq("id", userId)
    .maybeSingle();
  const plan = activePlan(data?.plan, data?.pro_until);
  return { plan, proUntil: plan === "pro" ? (data?.pro_until ?? null) : null };
}

export async function getMyPlan(userId: string): Promise<Plan> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("profiles").select("plan, pro_until").eq("id", userId).maybeSingle();
  // No row yet (the trigger hasn't fired) means the default plan.
  return activePlan(data?.plan, data?.pro_until);
}
