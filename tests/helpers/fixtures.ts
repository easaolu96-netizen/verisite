import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import type { PlatformInfo } from "@/lib/scanner/types";

export function readFixture(name: string): string {
  return fs.readFileSync(path.join(__dirname, "..", "fixtures", name), "utf8");
}

export function loadFixture(name: string) {
  return cheerio.load(readFixture(name));
}

export const UNKNOWN_PLATFORM: PlatformInfo = { builder: null, framework: null, host: null, label: "Unknown" };
export const LOVABLE_PLATFORM: PlatformInfo = {
  builder: "Lovable",
  framework: "Vite + React",
  host: null,
  label: "Lovable, Vite + React",
};

/**
 * Fake keys are built at runtime instead of being written out in the repo,
 * so GitHub secret scanning doesn't flag the test files.
 */
export const fake = {
  openai: () => "sk-" + "proj-" + "A1b2C3d4E5".repeat(6),
  anthropic: () => "sk-" + "ant-" + "api03-" + "x9Y8z7W6v5".repeat(5),
  stripeLive: () => "sk_" + "live_" + "51HxYzAbCdEfGhIjKlMnOpQrSt",
  paystackLive: () => "sk_" + "live_" + "0123456789abcdef0123456789abcdef01234567",
  paystackTest: () => "sk_" + "test_" + "fedcba9876543210fedcba9876543210fedcba98",
  aws: () => "AKIA" + "IOSFODNN7EXAMPLE",
  google: () => "AIza" + "SyD-1234567890abcdefghijklmnopqrstu",
  github: () => "ghp_" + "aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789",
  jwt: (payload: Record<string, unknown>) => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    return `${enc({ alg: "HS256", typ: "JWT" })}.${enc(payload)}.${"s1gnatur3".repeat(5)}`;
  },
};
