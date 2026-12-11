"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether this browser has a Supabase login cookie, so buttons can say "Sign up to scan" to
 * visitors without making the page itself depend on who is looking (it stays fast and cached).
 * Only for the wording: the server checks the real session on every scan.
 * Supabase names its cookie sb-<project>-auth-token (split into .0, .1 when large).
 */
function hasLoginCookie(): boolean {
  return /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);
}

const noop = () => () => {};

/** null until the page has loaded in the browser (the server can't see cookies here). */
export function useLoggedIn(): boolean | null {
  return useSyncExternalStore(noop, hasLoginCookie, () => null);
}
