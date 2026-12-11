import { afterEach, describe, expect, it, vi } from "vitest";
import { isOptedOut, parseOptOutList } from "@/lib/scanner/opt-out";
import { ScanBlockedError, normalizeScanUrl, safeFetch, type RawResponse, type RequestOnce } from "@/lib/scanner/safe-fetch";

describe("parseOptOutList", () => {
  it("is empty when the env var is unset or blank", () => {
    expect(parseOptOutList(undefined)).toEqual([]);
    expect(parseOptOutList("  ,  ")).toEqual([]);
  });

  it("cleans whatever form the domain was typed in", () => {
    expect(parseOptOutList("https://www.Example.com/about, shop.example.org.\nmyapp.lovable.app")).toEqual([
      "example.com",
      "shop.example.org",
      "myapp.lovable.app",
    ]);
  });

  it("drops entries that aren't domains", () => {
    expect(parseOptOutList("localhost, not a domain, ok.example")).toEqual(["ok.example"]);
  });

  it("stores international domains in the punycode form URLs use", () => {
    expect(parseOptOutList("bücher.example")).toEqual(["xn--bcher-kva.example"]);
  });
});

describe("isOptedOut", () => {
  const list = ["example.com"];

  it("matches the domain and its subdomains", () => {
    expect(isOptedOut("example.com", list)).toBe(true);
    expect(isOptedOut("www.example.com", list)).toBe(true);
    expect(isOptedOut("a.b.example.com", list)).toBe(true);
    expect(isOptedOut("EXAMPLE.com.", list)).toBe(true);
  });

  it("doesn't match lookalike domains", () => {
    expect(isOptedOut("notexample.com", list)).toBe(false);
    expect(isOptedOut("example.com.evil.net", list)).toBe(false);
    expect(isOptedOut("example.co", list)).toBe(false);
  });

  it("only blocks the subdomain that was listed, not its parent", () => {
    expect(isOptedOut("lovable.app", ["myapp.lovable.app"])).toBe(false);
    expect(isOptedOut("otherapp.lovable.app", ["myapp.lovable.app"])).toBe(false);
  });
});

describe("opt-out in the scanner", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses an opted-out site before the scan starts", () => {
    vi.stubEnv("SCAN_OPT_OUT_DOMAINS", "example.com");
    expect(() => normalizeScanUrl("www.example.com/pricing")).toThrow(ScanBlockedError);
    expect(() => normalizeScanUrl("myapp.lovable.app")).not.toThrow();
  });

  it("won't follow a redirect into an opted-out site, and never requests it", async () => {
    const requested: string[] = [];
    const routes: Record<string, RawResponse> = {
      "https://site.example/": { status: 302, headers: { location: "https://blocked.example/" }, body: Buffer.alloc(0), truncated: false },
    };
    const requestOnce: RequestOnce = async (url) => {
      requested.push(url.href);
      const res = routes[url.href];
      if (!res) throw new Error(`unexpected request to ${url.href}`);
      return res;
    };
    await expect(
      safeFetch("https://site.example/", {}, { lookupAll: async () => ["93.184.216.34"], requestOnce, optOutList: ["blocked.example"] }),
    ).rejects.toThrow("asked us not to scan");
    expect(requested).toEqual(["https://site.example/"]);
  });
});
