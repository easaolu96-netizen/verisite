"use client";

import { useEffect, useState } from "react";

/**
 * Whether the visitor has a working Verisite login, asked of the server (/api/me) rather than
 * guessed from a cookie, which can be stale. Pages stay the same for everyone (fast, cached) and
 * only the buttons change once the answer arrives. The server checks the session again on every
 * scan regardless, so this only decides what the buttons say.
 */
let inFlight: Promise<boolean> | null = null;

/** Asks the server now. Calls made at the same moment share one request. */
export function checkLoggedIn(): Promise<boolean> {
  inFlight ??= fetch("/api/me", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { loggedIn: false }))
    .then((d: { loggedIn?: unknown }) => d.loggedIn === true)
    .catch(() => false)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Supabase's login cookies, as a string that changes when someone logs in or out. */
function loginCookies(): string {
  return document.cookie
    .split(/;\s*/)
    .filter((c) => c.startsWith("sb-"))
    .sort()
    .join(";");
}

/**
 * null while asking; then true or false. The top bar stays on screen across pages, so this asks
 * again whenever the login cookies change (logging in or out), checked once a second.
 */
export function useLoggedIn(): boolean | null {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    let seen = loginCookies();
    const ask = () => checkLoggedIn().then((v) => live && setLoggedIn(v));
    ask();
    const timer = setInterval(() => {
      const now = loginCookies();
      if (now !== seen) {
        seen = now;
        ask();
      }
    }, 1000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  return loggedIn;
}
