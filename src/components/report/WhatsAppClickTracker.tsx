"use client";

import { useEffect } from "react";

/**
 * Counts "Fix this for me" clicks for the admin stats. One listener for the whole report
 * instead of making every button a client component. sendBeacon doesn't hold up the click,
 * so WhatsApp opens exactly as before even if counting fails.
 */
export function WhatsAppClickTracker({ scanId }: { scanId: string | null }) {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const link = (e.target as Element | null)?.closest?.("a[data-wa-placement]");
      if (!link) return;
      const body = JSON.stringify({ scanId, placement: link.getAttribute("data-wa-placement") });
      navigator.sendBeacon?.("/api/track/whatsapp", new Blob([body], { type: "application/json" }));
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [scanId]);
  return null;
}
