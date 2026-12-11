"use client";

import { useEffect, useRef } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
/** False when no site key is set (local testing): forms then don't wait for a token. */
export const TURNSTILE_ON = Boolean(SITE_KEY);
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * Cloudflare's bot check. It stays hidden unless Cloudflare wants the visitor to tick a box.
 * Inside a <form> it adds a hidden "cf-turnstile-response" field by itself. `onToken` is for
 * forms that send JSON instead. Change `resetKey` after a failed submit: a token works once.
 * Renders nothing when no site key is set (local testing).
 */
export function Turnstile({ onToken, resetKey = 0 }: { onToken?: (token: string) => void; resetKey?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const tokenCb = useRef(onToken);
  useEffect(() => {
    tokenCb.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!SITE_KEY || !box.current) return;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: SITE_KEY,
          appearance: "interaction-only",
          size: "flexible",
          callback: (t: string) => tokenCb.current?.(t),
          "expired-callback": () => tokenCb.current?.(""),
          // Cloudflare's code says why the check failed (wrong hostname, bad key, blocked browser).
          // Returning true tells Turnstile we handled it, so it doesn't throw.
          "error-callback": (code: string) => {
            console.warn(`Turnstile error ${code}`);
            tokenCb.current?.("");
            return true;
          },
        });
      })
      .catch((err) => console.error(err));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetKey > 0 && widget.current && window.turnstile) {
      tokenCb.current?.("");
      window.turnstile.reset(widget.current);
    }
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return <div ref={box} />;
}
