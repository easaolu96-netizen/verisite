import { describe, expect, it } from "vitest";
import { isBlockedIp } from "@/lib/scanner/ip";
import {
  FetchFailedError,
  ScanBlockedError,
  assertPublicHost,
  normalizeScanUrl,
  safeFetch,
  type RawResponse,
  type RequestOnce,
} from "@/lib/scanner/safe-fetch";

describe("isBlockedIp", () => {
  it.each([
    "10.0.0.1",
    "10.255.255.255",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "127.0.0.1",
    "127.10.0.5",
    "169.254.169.254", // cloud metadata
    "169.254.0.1",
    "0.0.0.0",
    "100.64.0.1",
    "::1",
    "::",
    "fc00::1",
    "fd12:3456:789a::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:a9fe:a9fe", // 169.254.169.254 as mapped hex
    "not-an-ip",
  ])("blocks %s", (ip) => {
    expect(isBlockedIp(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "172.15.0.1", "172.32.0.1", "192.169.0.1", "104.16.0.1", "2606:4700:4700::1111"])(
    "allows public %s",
    (ip) => {
      expect(isBlockedIp(ip)).toBe(false);
    },
  );
});

describe("normalizeScanUrl", () => {
  it("adds https:// when missing", () => {
    expect(normalizeScanUrl("myapp.lovable.app").href).toBe("https://myapp.lovable.app/");
  });

  it("keeps a port without mistaking it for a scheme", () => {
    expect(normalizeScanUrl("example.com:8080/path").href).toBe("https://example.com:8080/path");
  });

  it.each(["ftp://example.com", "file:///etc/passwd", "javascript:alert(1)", "data:text/html,hi", "gopher://x.com"])(
    "rejects non-http scheme %s",
    (url) => {
      expect(() => normalizeScanUrl(url)).toThrow(ScanBlockedError);
    },
  );

  it("rejects credentials in the URL", () => {
    expect(() => normalizeScanUrl("https://user:pass@example.com")).toThrow(ScanBlockedError);
  });

  it("rejects empty input and single-label hosts", () => {
    expect(() => normalizeScanUrl("  ")).toThrow(ScanBlockedError);
    expect(() => normalizeScanUrl("intranet")).toThrow(ScanBlockedError);
  });
});

describe("assertPublicHost", () => {
  const lookup = (map: Record<string, string[]>) => async (host: string) => {
    if (!map[host]) throw new Error("ENOTFOUND");
    return map[host];
  };

  it.each(["127.0.0.1", "[::1]", "169.254.169.254", "10.1.2.3", "localhost", "printer.local", "db.internal"])(
    "blocks %s without needing DNS",
    async (host) => {
      await expect(assertPublicHost(host, lookup({}))).rejects.toThrow(ScanBlockedError);
    },
  );

  it("blocks a domain that resolves to a private IP", async () => {
    await expect(assertPublicHost("evil.example", lookup({ "evil.example": ["10.0.0.5"] }))).rejects.toThrow(
      ScanBlockedError,
    );
  });

  it("blocks a domain with one public and one private record", async () => {
    await expect(
      assertPublicHost("mixed.example", lookup({ "mixed.example": ["93.184.216.34", "127.0.0.1"] })),
    ).rejects.toThrow(ScanBlockedError);
  });

  it("allows a domain that resolves only to public IPs", async () => {
    await expect(assertPublicHost("ok.example", lookup({ "ok.example": ["93.184.216.34"] }))).resolves.toBeUndefined();
  });

  it("reports unknown domains as a fetch failure, not a block", async () => {
    await expect(assertPublicHost("nope.example", lookup({}))).rejects.toThrow(FetchFailedError);
  });

  it("blocks decimal and hex IP tricks after URL parsing", async () => {
    // The URL parser turns these into 127.0.0.1, which must be caught.
    for (const raw of ["http://2130706433/", "http://0x7f000001/", "http://127.1/"]) {
      const host = new URL(raw).hostname;
      await expect(assertPublicHost(host, lookup({}))).rejects.toThrow(ScanBlockedError);
    }
  });
});

describe("safeFetch redirects", () => {
  const PUBLIC_DNS = async (host: string) => {
    if (host === "internal.example") return ["192.168.0.10"];
    return ["93.184.216.34"];
  };

  const ok = (body = "<html></html>"): RawResponse => ({
    status: 200,
    headers: { "content-type": "text/html" },
    body: Buffer.from(body),
    truncated: false,
  });
  const redirect = (location: string): RawResponse => ({
    status: 302,
    headers: { location },
    body: Buffer.alloc(0),
    truncated: false,
  });

  /** Fake network: maps a full URL to the response it returns, and records every URL requested. */
  function fakeNetwork(routes: Record<string, RawResponse>) {
    const requested: string[] = [];
    const requestOnce: RequestOnce = async (url) => {
      requested.push(url.href);
      const res = routes[url.href];
      if (!res) throw new Error(`unexpected request to ${url.href}`);
      return res;
    };
    return { requestOnce, requested };
  }

  it("follows a normal redirect and reports the final URL", async () => {
    const net = fakeNetwork({
      "http://site.example/": redirect("https://site.example/"),
      "https://site.example/": ok("hello"),
    });
    const res = await safeFetch("http://site.example/", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce });
    expect(res.finalUrl).toBe("https://site.example/");
    expect(res.body).toBe("hello");
    expect(res.redirects).toEqual(["https://site.example/"]);
  });

  it("blocks a redirect to a private IP and never requests it", async () => {
    const net = fakeNetwork({ "https://site.example/": redirect("http://169.254.169.254/latest/meta-data/") });
    await expect(
      safeFetch("https://site.example/", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce }),
    ).rejects.toThrow(ScanBlockedError);
    expect(net.requested).toEqual(["https://site.example/"]);
  });

  it("blocks a redirect to a hostname that resolves to a private IP", async () => {
    const net = fakeNetwork({ "https://site.example/": redirect("https://internal.example/admin") });
    await expect(
      safeFetch("https://site.example/", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce }),
    ).rejects.toThrow(ScanBlockedError);
    expect(net.requested).toHaveLength(1);
  });

  it("blocks a redirect to a non-http scheme", async () => {
    const net = fakeNetwork({ "https://site.example/": redirect("file:///etc/passwd") });
    await expect(
      safeFetch("https://site.example/", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce }),
    ).rejects.toThrow(ScanBlockedError);
  });

  it("stops after 5 redirects", async () => {
    const routes: Record<string, RawResponse> = {};
    for (let i = 0; i < 10; i++) routes[`https://site.example/${i}`] = redirect(`https://site.example/${i + 1}`);
    const net = fakeNetwork(routes);
    await expect(
      safeFetch("https://site.example/0", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce }),
    ).rejects.toThrow(FetchFailedError);
    // The first request plus 5 redirects.
    expect(net.requested).toHaveLength(6);
  });

  it("allows exactly 5 redirects", async () => {
    const routes: Record<string, RawResponse> = {};
    for (let i = 0; i < 5; i++) routes[`https://site.example/${i}`] = redirect(`https://site.example/${i + 1}`);
    routes["https://site.example/5"] = ok("done");
    const net = fakeNetwork(routes);
    const res = await safeFetch("https://site.example/0", {}, { lookupAll: PUBLIC_DNS, requestOnce: net.requestOnce });
    expect(res.body).toBe("done");
  });

  it("never asks for more than 5 MB even if a caller does", async () => {
    let askedFor = 0;
    const requestOnce: RequestOnce = async (_url, opts) => {
      askedFor = opts.maxBytes;
      return ok();
    };
    await safeFetch("https://site.example/", { maxBytes: 50 * 1024 * 1024 }, { lookupAll: PUBLIC_DNS, requestOnce });
    expect(askedFor).toBe(5 * 1024 * 1024);
  });
});
