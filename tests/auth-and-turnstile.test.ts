import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { passwordProblem, MIN_PASSWORD } from "@/lib/password";
import { safeNext } from "@/lib/auth-next";
import { verifyTurnstile } from "@/lib/turnstile";
import { contentSecurityPolicy } from "@/lib/security-headers";

afterEach(() => {
  delete process.env.TURNSTILE_SECRET_KEY;
  delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  vi.unstubAllGlobals();
});

describe("passwords", () => {
  it("needs at least 8 characters", () => {
    expect(MIN_PASSWORD).toBe(8);
    expect(passwordProblem("short")).toMatch(/at least 8/);
    expect(passwordProblem("long enough")).toBeNull();
  });

  it("refuses passwords longer than bcrypt can use", () => {
    expect(passwordProblem("a".repeat(73))).toMatch(/at most 72/);
  });
});

describe("after login", () => {
  it("allows the reset page and refuses anything off the list", () => {
    expect(safeNext("/reset-password")).toBe("/reset-password");
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
  });
});

describe("Turnstile", () => {
  it("is skipped when no keys are set (local testing)", async () => {
    expect(await verifyTurnstile(undefined)).toBe(true);
  });

  it("refuses a missing token once configured, without calling Cloudflare", async () => {
    process.env.TURNSTILE_SECRET_KEY = "secret";
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile("")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trusts only Cloudflare's answer, and fails closed when Cloudflare can't be reached", async () => {
    process.env.TURNSTILE_SECRET_KEY = "secret";
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: async () => ({ success: true }) }));
    expect(await verifyTurnstile("tok", "1.2.3.4")).toBe(true);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: async () => ({ success: false }) }));
    expect(await verifyTurnstile("tok")).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await verifyTurnstile("tok")).toBe(false);
  });
});

describe("CSP", () => {
  it("lets in Cloudflare's bot check and nothing else new", () => {
    const csp = contentSecurityPolicy({ dev: false });
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com");
    expect(csp).toContain("frame-src https://challenges.cloudflare.com");
    expect(csp).not.toContain("unsafe-eval");
  });
});

describe("scanner ports", () => {
  it("allows normal web ports and refuses others", async () => {
    const { normalizeScanUrl } = await import("@/lib/scanner/safe-fetch");
    expect(normalizeScanUrl("example.com").href).toBe("https://example.com/");
    expect(normalizeScanUrl("example.com:8443").port).toBe("8443");
    expect(() => normalizeScanUrl("example.com:22")).toThrow(/usual ports/);
    expect(() => normalizeScanUrl("http://example.com:5432")).toThrow(/usual ports/);
  });
});

describe("client IP", () => {
  it("trusts Netlify's header, then only the last forwarded entry", async () => {
    const { clientIp } = await import("@/lib/rate-limit");
    expect(clientIp(new Headers({ "x-nf-client-connection-ip": "1.1.1.1", "x-forwarded-for": "6.6.6.6" }))).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 2.2.2.2" }))).toBe("2.2.2.2");
  });
});
