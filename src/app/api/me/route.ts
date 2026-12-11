import { NextResponse } from "next/server";
import { getViewer } from "@/lib/viewer";

/**
 * GET /api/me -> { loggedIn: boolean }
 * Pages are the same for everyone (so they stay cached), and a login cookie in the browser can be
 * expired. This asks Supabase whether the session is really valid, so "Scan free" is only shown
 * to a real, working account. Says nothing else about the user.
 */
export async function GET() {
  const viewer = await getViewer();
  return NextResponse.json({ loggedIn: Boolean(viewer.user) && !viewer.disabled }, { headers: { "Cache-Control": "private, no-store" } });
}
