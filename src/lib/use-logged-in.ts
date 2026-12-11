"use client";

import { useEffect, useState } from "react";

/**
 * Who is logged in, asked of the server (/api/me) rather than guessed from a cookie, which can be
 * stale. Pages stay the same for everyone (fast, cached) and only the buttons change once the
 * answer arrives. The server checks the session again on every scan regardless, so this only
 * decides what the page shows.
 */
export type Account = { email: string; owner: boolean };

let inFlight: Promise<Account | false> | null = null;

/** Asks the server now: the account, or false. Calls made at the same moment share one request. */
export function checkAccount(): Promise<Account | false> {
  inFlight ??= fetch("/api/me", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : { loggedIn: false }))
    .then((d: { loggedIn?: unknown; email?: unknown; owner?: unknown }) =>
      d.loggedIn === true ? { email: typeof d.email === "string" ? d.email : "", owner: d.owner === true } : (false as const),
    )
    .catch(() => false as const)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export async function checkLoggedIn(): Promise<boolean> {
  return (await checkAccount()) !== false;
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
 * null while asking; then the account or false. The top bar stays on screen across pages, so this
 * asks again whenever the login cookies change (logging in or out), checked once a second.
 */
export function useAccount(): Account | false | null {
  const [account, setAccount] = useState<Account | false | null>(null);
  useEffect(() => {
    let live = true;
    let seen = loginCookies();
    const ask = () => checkAccount().then((a) => live && setAccount(a));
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
  return account;
}

/** null while asking; then true or false. */
export function useLoggedIn(): boolean | null {
  const account = useAccount();
  return account === null ? null : account !== false;
}
