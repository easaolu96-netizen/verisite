import { NextResponse } from "next/server";
import { getViewer } from "@/lib/viewer";

/**
 * GET /api/me -> { loggedIn, email?, owner? }
 * Pages are the same for everyone (so they stay cached), and a login cookie in the browser can be
 * expired. This asks Supabase whether the session is really valid, so "Scan free" is only shown
 * to a real, working account, and the scan box can say which account it is.
 * Only ever answers about the person asking (their own session), and is never cached.
 */
export async function GET() {
  const viewer = await getViewer();
  const headers = { "Cache-Control": "private, no-store" };
  if (!viewer.user || viewer.disabled) return NextResponse.json({ loggedIn: false }, { headers });
  return NextResponse.json({ loggedIn: true, email: viewer.user.email ?? "", owner: viewer.admin }, { headers });
}
