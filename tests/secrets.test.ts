import { describe, expect, it } from "vitest";
import { decodeJwtPayload, findSecrets, runSecretChecks } from "@/lib/scanner/checks/secrets";
import { maskSecret } from "@/lib/scanner/checks/util";
import { UNKNOWN_PLATFORM, LOVABLE_PLATFORM, fake } from "./helpers/fixtures";

const js = (content: string) => [{ url: "https://site.example/assets/index.js", content }];

describe("maskSecret", () => {
  it("keeps only the first 6 and last 4 characters", () => {
    expect(maskSecret("sk_live_abcdefghijklmnop1234")).toBe("sk_liv…1234");
  });
});

describe("findSecrets", () => {
  it.each([
    ["openai", fake.openai()],
    ["anthropic", fake.anthropic()],
    ["stripe", fake.stripeLive()],
    ["paystack-live", fake.paystackLive()],
    ["paystack-test", fake.paystackTest()],
    ["aws", fake.aws()],
    ["google", fake.google()],
    ["github", fake.github()],
  ])("finds a %s key in minified JS", (type, key) => {
    const found = findSecrets(js(`var a=1;const k="${key}";fetch(u,{headers:{Authorization:"Bearer "+k}})`));
    expect(found.map((f) => f.type)).toEqual([type]);
    expect(found[0].masked).toBe(`${key.slice(0, 6)}…${key.slice(-4)}`);
  });

  it("doesn't label an Anthropic key as OpenAI", () => {
    expect(findSecrets(js(fake.anthropic())).map((f) => f.type)).toEqual(["anthropic"]);
  });

  it("doesn't flag ordinary minified code", () => {
    const code = 'function sk(){return"sk-loading-spinner-wrapper-container"}var AIza=1;const x="eyJhbGciOi";';
    expect(findSecrets(js(code))).toEqual([]);
  });

  it("de-duplicates the same key across files", () => {
    const key = fake.aws();
    const found = findSecrets([
      { url: "a.js", content: key },
      { url: "b.js", content: key },
    ]);
    expect(found).toHaveLength(1);
  });

  describe("Supabase JWTs", () => {
    it("flags a service_role key", () => {
      const token = fake.jwt({ iss: "supabase", ref: "abcd", role: "service_role" });
      expect(decodeJwtPayload(token)?.role).toBe("service_role");
      expect(findSecrets(js(`createClient(url,"${token}")`)).map((f) => f.type)).toEqual(["supabase-service"]);
    });

    it("recognises the anon key", () => {
      const token = fake.jwt({ iss: "supabase", ref: "abcd", role: "anon" });
      expect(findSecrets(js(`createClient(url,"${token}")`)).map((f) => f.type)).toEqual(["supabase-anon"]);
    });

    it("ignores unrelated JWTs", () => {
      const token = fake.jwt({ sub: "123", name: "someone" });
      expect(findSecrets(js(token))).toEqual([]);
    });
  });

  it("notes Firebase config as info", () => {
    const code = 'initializeApp({apiKey:"x",authDomain:"my-app.firebaseapp.com",projectId:"my-app"})';
    expect(findSecrets(js(code)).map((f) => f.type)).toEqual(["firebase"]);
  });
});

describe("runSecretChecks", () => {
  it("passes when nothing is found", () => {
    const checks = runSecretChecks([], UNKNOWN_PLATFORM);
    expect(checks).toHaveLength(1);
    expect(checks[0].status).toBe("pass");
  });

  it("fails as critical for service_role and passes for anon", () => {
    const service = fake.jwt({ iss: "supabase", role: "service_role" });
    const anon = fake.jwt({ iss: "supabase", role: "anon" });
    const checks = runSecretChecks(findSecrets(js(`${service} ${anon}`)), LOVABLE_PLATFORM);

    const serviceCheck = checks.find((c) => c.id === "secret-supabase-service")!;
    expect(serviceCheck.status).toBe("fail");
    expect(serviceCheck.severity).toBe("critical");
    expect(serviceCheck.fix.join(" ")).toContain("Supabase Edge Function");

    const anonCheck = checks.find((c) => c.id === "secret-supabase-anon")!;
    expect(anonCheck.status).toBe("pass");
    expect(anonCheck.why).toContain("Row Level Security");
  });

  it("warns (not fails) for Google keys", () => {
    const checks = runSecretChecks(findSecrets(js(fake.google())), UNKNOWN_PLATFORM);
    expect(checks.find((c) => c.id === "secret-google")!.status).toBe("warn");
  });

  it("never puts a full secret in the results", () => {
    const keys = [fake.openai(), fake.stripeLive(), fake.paystackLive(), fake.github(), fake.jwt({ role: "service_role", iss: "supabase" })];
    const serialized = JSON.stringify(runSecretChecks(findSecrets(js(keys.join(";"))), UNKNOWN_PLATFORM));
    for (const key of keys) expect(serialized).not.toContain(key);
  });
});
