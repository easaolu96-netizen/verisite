"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getViewer } from "@/lib/viewer";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizeScanUrl } from "@/lib/scanner/safe-fetch";
import { MONITOR_LIMITS, ADMIN_MONITOR_LIMIT } from "@/lib/plans";

export type MonitorState = { error: string | null };

/** Watch the site from one of the user's own scans. That scan becomes the first thing rescans compare against. */
export async function watchSite(scanId: string): Promise<MonitorState> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return { error: "Log in again to watch this site." };

  try {
    const viewer = await getViewer();
    if (viewer.disabled) return { error: "This account has been disabled." };
    const limit = viewer.admin ? ADMIN_MONITOR_LIMIT : MONITOR_LIMITS[viewer.plan];
    if (limit === 0) return { error: "Weekly rescans come with Pro." };

    // Read through the user's session: RLS only returns the scan if it's theirs.
    const supabase = await supabaseServer();
    const { data: scan } = await supabase.from("scans").select("id, url").eq("id", scanId).maybeSingle();
    if (!scan) return { error: "That scan isn't in your account." };

    const db = supabaseAdmin();
    const { count } = await db.from("monitors").select("id", { count: "exact", head: true }).eq("user_id", user.id);
    if ((count ?? 0) >= limit) {
      return { error: `Your plan watches ${limit} site${limit === 1 ? "" : "s"}. Stop watching one first.` };
    }

    const url = normalizeScanUrl(scan.url).href;
    const { error } = await db.from("monitors").insert({ user_id: user.id, url, last_scan_id: scan.id, last_run_at: new Date().toISOString() });
    if (error?.code === "23505") return { error: "You already watch this site." };
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("[monitor] watch failed", err);
    return { error: "We couldn't watch this site. Try again in a minute." };
  }
  // The dashboard is read per request; refresh() re-renders it with the change.
  refresh();
  return { error: null };
}

export async function stopWatching(monitorId: string): Promise<void> {
  const user = await getCurrentUser().catch(() => null);
  if (!user) return;
  // The user_id filter is what stops someone removing another person's monitor.
  const { error } = await supabaseAdmin().from("monitors").delete().eq("id", monitorId).eq("user_id", user.id);
  if (error) console.error("[monitor] stop failed", error.message);
  // The dashboard is read per request; refresh() re-renders it with the change.
  refresh();
}
