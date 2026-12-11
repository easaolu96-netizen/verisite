import { NextResponse } from "next/server";
import { verifyPaystackSignature } from "@/lib/paystack/signature";
import { handlePaystackEvent, type PaystackEvent } from "@/lib/paystack/webhook";
import { supabasePaymentStore } from "@/lib/paystack/store";
import { planCodes } from "@/lib/paystack/plans";

/**
 * POST /api/paystack/webhook
 * The only place a payment becomes successful, a report unlocks or a plan changes.
 * Set this URL in Paystack: Dashboard > Settings > API Keys & Webhooks > Webhook URL.
 */
export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY ?? "";
  // The signature covers the exact bytes Paystack sent, so read the raw text before parsing.
  const raw = await request.text();
  if (!verifyPaystackSignature(raw, request.headers.get("x-paystack-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const outcome = await handlePaystackEvent(event, supabasePaymentStore, planCodes());
    if (outcome === "amount_mismatch" || outcome === "plan_mismatch" || outcome === "unknown_payment") {
      console.warn(`[paystack] ${event.event}: ${outcome}`, String((event.data as { reference?: unknown })?.reference ?? ""));
    }
    return NextResponse.json({ ok: true, outcome });
  } catch (err) {
    // A 500 makes Paystack retry later, which is what we want if the database hiccuped.
    console.error("[paystack] webhook failed", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
