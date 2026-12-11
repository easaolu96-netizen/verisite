import { supabaseConfigured } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { clientIp, currentWindowStart } from "@/lib/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** More clicks than this from one IP in an hour aren't counted, so a script can't inflate the stats. */
const CLICKS_PER_HOUR = 20;

/**
 * POST /api/track/whatsapp  { scanId: string | null, placement: "banner" | "check" }
 * Always answers 204: the browser has already gone to WhatsApp and nothing waits on this.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!supabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return done;

  let body: { scanId?: unknown; placement?: unknown };
  try {
    body = await request.json();
  } catch {
    return done;
  }
  const placement = body.placement === "banner" || body.placement === "check" ? body.placement : null;
  const scanId = typeof body.scanId === "string" && UUID_RE.test(body.scanId) ? body.scanId : null;
  if (!placement) return done;

  try {
    const db = supabaseAdmin();
    const { data: used } = await db.rpc("increment_rate_limit", {
      p_key: `wa:${clientIp(request.headers)}`,
      p_window_start: currentWindowStart(),
    });
    if (Number(used) > CLICKS_PER_HOUR) return done;
    // A made-up scan id would fail the foreign key; count the click without it instead.
    const { error } = await db.from("whatsapp_clicks").insert({ scan_id: scanId, placement });
    if (error && scanId) await db.from("whatsapp_clicks").insert({ scan_id: null, placement });
  } catch (err) {
    console.error("[track] whatsapp click", err);
  }
  return done;
}
