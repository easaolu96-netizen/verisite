"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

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

/** null while asking; then true or false. Asks again on every page change (logging in or out moves pages). */
export function useLoggedIn(): boolean | null {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    checkLoggedIn().then((v) => live && setLoggedIn(v));
    return () => {
      live = false;
    };
  }, [pathname]);
  return loggedIn;
}
