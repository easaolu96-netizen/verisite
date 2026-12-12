"use client";

import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";

/** Chrome, Edge and Android fire this when the site can be installed. Not in TypeScript's DOM types yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Mode = "hidden" | "prompt" | "ios";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * "Install app". On Android and desktop Chrome/Edge it opens the browser's own install prompt.
 * iPhone and iPad have no prompt, so it shows the two taps instead. Hidden once installed, or
 * where installing isn't possible. Also registers the service worker that makes installing possible.
 */
export function InstallButton({ className = "", compact = false, onDone }: { className?: string; compact?: boolean; onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [event, setEvent] = useState<InstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (isInstalled()) return;

    const onPrompt = (e: Event) => {
      // Keep the browser's mini-bar quiet; our button offers it instead.
      e.preventDefault();
      setEvent(e as InstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // iOS never fires beforeinstallprompt; Safari can still add to the home screen by hand.
    const iosTimer = isIos() ? setTimeout(() => setMode((m) => (m === "hidden" ? "ios" : m)), 0) : undefined;
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      clearTimeout(iosTimer);
    };
  }, []);

  if (mode === "hidden") return null;

  async function install() {
    if (mode === "ios") {
      setShowIosHelp((v) => !v);
      return;
    }
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    // A prompt can only be used once. If they said no, the browser may offer it again later.
    setEvent(null);
    setMode("hidden");
    if (outcome === "accepted") onDone?.();
  }

  return (
    <div className="relative">
      <button type="button" onClick={install} aria-expanded={mode === "ios" ? showIosHelp : undefined} aria-label={compact ? "Install app" : undefined}
        className={`${buttonClasses({ variant: "ghost", className: compact ? "h-10 px-3" : "" })} ${className}`}
      >
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="1.5" width="8" height="13" rx="1.5" />
          <path d="M8 5v5M6 8l2 2 2-2" />
        </svg>
        {compact ? <span className="text-small">Install</span> : "Install app"}
      </button>
      {showIosHelp && (
        <p role="status" className="absolute right-0 top-full z-10 mt-2 w-64 rounded-md border border-border-default bg-bg-page p-3 text-small text-text-primary shadow-card">
          Tap <span className="font-semibold">Share</span> at the bottom of Safari, then <span className="font-semibold">Add to Home Screen</span>.
        </p>
      )}
    </div>
  );
}
