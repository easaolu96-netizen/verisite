/**
 * Where to send someone after they log in. Only these fixed paths are allowed, so a link
 * like /login?next=https://evil.example can't turn our login into an open redirect.
 */
const ALLOWED = ["/dashboard", "/pricing", "/reset-password"] as const;

export const NEXT_COOKIE = "verisite_next";

export function safeNext(value: string | null | undefined): string {
  return value && (ALLOWED as readonly string[]).includes(value) ? value : "/dashboard";
}
