"use client";

import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
export const THEME_KEY = "verisite-theme";

/** Browser-bar colours, matching --color-bg-page in each mode (globals.css). */
const BAR = { light: "#ffffff", dark: "#0e0e10" } as const;

/**
 * Runs in <head> before the page paints, so a dark-mode visitor never sees a white flash.
 * The saved choice wins; otherwise the phone/computer setting. Kept tiny and self-contained.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==="dark"?"${BAR.dark}":"${BAR.light}"}catch(e){}})()`;

function current(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[theme]);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private browsing can refuse storage; the switch still works for this visit.
  }
  listeners.forEach((l) => l());
}

/** Sun/moon button. Every copy on the page stays in step (top bar on desktop and phone). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, current, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => apply(next)}
      aria-label={theme ? `Switch to ${next} mode` : "Switch colour mode"}
      title={theme ? `${next === "dark" ? "Dark" : "Light"} mode` : undefined}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:bg-bg-subtle hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-default ${className}`}
    >
      {/* Moon in light mode (go dark), sun in dark mode (go light). Before the browser knows, a moon. */}
      {theme === "dark" ? (
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7z" />
        </svg>
      )}
    </button>
  );
}
