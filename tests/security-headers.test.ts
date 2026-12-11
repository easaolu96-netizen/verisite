import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";

describe("security headers", () => {
  const prod = securityHeaders({ dev: false, supabaseUrl: "https://abc.supabase.co" });
  const get = (name: string) => prod.find((h) => h.key === name)?.value;

  it("sets every header our own scanner checks for", () => {
    for (const name of ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) {
      expect(get(name), name).toBeTruthy();
    }
    expect(Number(get("Strict-Transport-Security")!.match(/max-age=(\d+)/)![1])).toBeGreaterThanOrEqual(15552000);
  });

  it("never allows eval in production", () => {
    expect(contentSecurityPolicy({ dev: false })).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ dev: true })).toContain("unsafe-eval");
  });

  it("blocks framing and only talks to our own Supabase project", () => {
    const csp = get("Content-Security-Policy")!;
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("connect-src 'self' https://abc.supabase.co wss://abc.supabase.co");
    expect(csp).not.toMatch(/connect-src[^;]*\*/);
  });
});
