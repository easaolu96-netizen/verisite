import { NextResponse } from "next/server";
import { runScan } from "@/lib/scanner/run-scan";
import { FetchFailedError, ScanBlockedError, normalizeScanUrl } from "@/lib/scanner/safe-fetch";
import { clientIp, consumeScanQuota } from "@/lib/rate-limit";
import { saveScan } from "@/lib/scans";
import { getViewer, recordActivity } from "@/lib/viewer";
import { limitReachedMessage, secondsUntilReset } from "@/lib/scan-limits";
import { TURNSTILE_FAILED, verifyTurnstile } from "@/lib/turnstile";
import { getProSettings } from "@/lib/settings";

export const maxDuration = 60;

/**
 * POST /api/scan  { url: string }  ->  { id: string }
 * The browser then navigates to /report/{id}.
 */
export async function POST(request: Request) {
  let body: { url?: unknown; turnstileToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON like { \"url\": \"https://example.com\" }." }, { status: 400 });
  }
  if (typeof body.url !== "string") {
    return NextResponse.json({ error: "Paste a link to scan." }, { status: 400 });
  }

  // Reject obviously bad input before it costs the user one of their scans.
  try {
    normalizeScanUrl(body.url);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  // Scanning needs an account. Counting logged-out visitors by IP alone isn't enough: mobile
  // networks and VPNs hand out new IPs all the time, so "1 free scan a month" would have no limit.
  // The plan decides the limit (scan-limits.ts), counted per account and per IP.
  const viewer = await getViewer();
  if (viewer.disabled) {
    return NextResponse.json({ error: "This account has been disabled." }, { status: 403 });
  }
  if (!viewer.user) {
    return NextResponse.json({ error: "Create a free account to scan. It takes a minute.", code: "login" }, { status: 401 });
  }
  const userId = viewer.user.id;
  const ip = clientIp(request.headers);

  // Cloudflare's bot check, before a scan is counted or run: bots shouldn't use up anyone's quota or our server.
  if (!(await verifyTurnstile(body.turnstileToken, ip))) {
    return NextResponse.json({ error: TURNSTILE_FAILED, code: "turnstile" }, { status: 403 });
  }

  try {
    // Pro's daily scans are set by the owner in /admin.
    const { scansPerDay } = await getProSettings();
    const quota = await consumeScanQuota({ ip, userId, access: viewer.access, proScansPerDay: scansPerDay });
    if (!quota.allowed) {
      return NextResponse.json(
        { error: limitReachedMessage(viewer.access, scansPerDay) },
        { status: 429, headers: { "Retry-After": String(secondsUntilReset(quota.per ?? "hour")) } },
      );
    }
  } catch (err) {
    console.error("[scan] rate limit error", err);
    // Locally, show the real cause (usually missing Supabase env vars). In production keep it generic.
    const message =
      process.env.NODE_ENV === "development"
        ? `Dev only: ${(err as Error).message}`
        : "Scanning is unavailable right now. Try again in a minute.";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  try {
    const report = await runScan(body.url);
    const id = await saveScan(report, userId);
    if (userId) await recordActivity(userId, ip);
    return NextResponse.json({ id });
  } catch (err) {
    if (err instanceof ScanBlockedError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof FetchFailedError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error("[scan] unexpected error", err);
    return NextResponse.json({ error: "Something went wrong on our side while scanning. Try again." }, { status: 500 });
  }
}
