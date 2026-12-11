import type { CheckResult, PlatformInfo, Severity } from "../types";
import { envVarHint, serverSideHome } from "../tips";
import { maskSecret } from "./util";

export type SecretType =
  | "openai"
  | "anthropic"
  | "stripe"
  | "paystack-live"
  | "paystack-test"
  | "aws"
  | "github"
  | "supabase-service"
  | "google"
  | "supabase-anon"
  | "firebase";

export interface SecretFinding {
  type: SecretType;
  /** First 6 + last 4 characters. The full value never leaves findSecrets(). */
  masked: string;
  /** The JS file (or page) it was found in. */
  source: string;
}

export interface ScriptSource {
  url: string;
  content: string;
}

interface Pattern {
  type: SecretType;
  regex: RegExp;
}

// Order matters: Paystack keys share the sk_live_ prefix with Stripe, so they're matched first
// and the Stripe pattern skips values already claimed.
const PATTERNS: Pattern[] = [
  { type: "anthropic", regex: /\bsk-ant-[A-Za-z0-9_-]{32,}/g },
  { type: "openai", regex: /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{40,}/g },
  { type: "openai", regex: /\bsk-[A-Za-z0-9]{48}(?![A-Za-z0-9])/g },
  { type: "paystack-live", regex: /\bsk_live_[0-9a-f]{40}(?![0-9A-Za-z])/g },
  { type: "paystack-test", regex: /\bsk_test_[0-9a-f]{40}(?![0-9A-Za-z])/g },
  { type: "stripe", regex: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/g },
  { type: "aws", regex: /\bAKIA[0-9A-Z]{16}(?![0-9A-Z])/g },
  { type: "github", regex: /\bghp_[A-Za-z0-9]{36}(?![A-Za-z0-9])/g },
  { type: "github", regex: /\bgithub_pat_[A-Za-z0-9_]{50,}/g },
  { type: "supabase-service", regex: /\bsb_secret_[A-Za-z0-9_-]{20,}/g },
  { type: "google", regex: /\bAIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])/g },
];

const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
const FIREBASE_REGEX = /[\w-]+\.firebaseapp\.com/;

/** Decode a JWT payload without verifying it. Returns null if it isn't valid JSON. */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const json = Buffer.from(part, "base64url").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function findSecrets(sources: ScriptSource[]): SecretFinding[] {
  const findings: SecretFinding[] = [];
  // Full values live only in this Set for de-duplication, inside this function call.
  const seen = new Set<string>();

  const add = (type: SecretType, value: string, source: string) => {
    if (seen.has(value)) return;
    seen.add(value);
    findings.push({ type, masked: maskSecret(value), source });
  };

  for (const { url, content } of sources) {
    for (const { type, regex } of PATTERNS) {
      for (const match of content.matchAll(regex)) {
        const value = match[0];
        if (type === "openai" && value.startsWith("sk-ant-")) continue;
        if (seen.has(value)) continue;
        add(type, value, url);
      }
    }

    for (const match of content.matchAll(JWT_REGEX)) {
      const payload = decodeJwtPayload(match[0]);
      if (!payload) continue;
      const isSupabase = typeof payload.ref === "string" || String(payload.iss || "").includes("supabase");
      if (payload.role === "service_role") add("supabase-service", match[0], url);
      else if (payload.role === "anon" && isSupabase) add("supabase-anon", match[0], url);
    }

    if (FIREBASE_REGEX.test(content) && /apiKey/.test(content) && !findings.some((f) => f.type === "firebase")) {
      findings.push({ type: "firebase", masked: (content.match(FIREBASE_REGEX) || [""])[0], source: url });
    }
  }
  return findings;
}

interface SecretMeta {
  title: string;
  status: "fail" | "warn" | "pass" | "info";
  severity: Severity;
  weight: number;
  summary: string;
  why: string;
  rotateAt?: string;
}

const META: Record<SecretType, SecretMeta> = {
  openai: {
    title: "OpenAI API key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "Your OpenAI secret key is in the code that every visitor downloads.",
    why: "Anyone can copy it and run requests on your account. People scan sites for these keys automatically and can run up a large bill within hours.",
    rotateAt: "platform.openai.com/api-keys",
  },
  anthropic: {
    title: "Anthropic API key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "Your Anthropic secret key is in the code that every visitor downloads.",
    why: "Anyone can copy it and use Claude on your bill.",
    rotateAt: "console.anthropic.com/settings/keys",
  },
  stripe: {
    title: "Stripe live secret key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "A Stripe live secret (or restricted) key is in your frontend code.",
    why: "With this key someone can issue refunds, read customer data and create charges on your Stripe account.",
    rotateAt: "dashboard.stripe.com/apikeys",
  },
  "paystack-live": {
    title: "Paystack live secret key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "Your Paystack live secret key is in your frontend code.",
    why: "With this key someone can read your transactions and customer details and start transfers from your balance.",
    rotateAt: "dashboard.paystack.com/#/settings/developers",
  },
  "paystack-test": {
    title: "Paystack test secret key in your JavaScript",
    status: "fail",
    severity: "high",
    weight: 15,
    summary: "A Paystack test secret key is in your frontend code.",
    why: "Test keys can't move real money, but this usually means the live key ends up in the same place when you switch over.",
    rotateAt: "dashboard.paystack.com/#/settings/developers",
  },
  aws: {
    title: "AWS access key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "An AWS access key ID is in your frontend code. The secret half is usually nearby.",
    why: "Leaked AWS keys get picked up by bots within minutes and used for crypto mining on your account.",
    rotateAt: "console.aws.amazon.com/iam (Users > Security credentials)",
  },
  github: {
    title: "GitHub token in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 25,
    summary: "A GitHub personal access token is in your frontend code.",
    why: "Depending on its scopes, someone can read or push to your repositories.",
    rotateAt: "github.com/settings/tokens",
  },
  "supabase-service": {
    title: "Supabase service_role key in your JavaScript",
    status: "fail",
    severity: "critical",
    weight: 30,
    summary: "Your Supabase service_role (secret) key is in the code every visitor downloads.",
    why: "This key ignores Row Level Security. Anyone who has it can read, change or delete every row in every table, including all your users' data.",
    rotateAt: "your Supabase dashboard > Project Settings > API Keys",
  },
  google: {
    title: "Google API key in your JavaScript",
    status: "warn",
    severity: "medium",
    weight: 5,
    summary: "A Google API key (AIza...) is in your frontend code.",
    why: "Some Google keys are meant to be public (Maps, Firebase), but an unrestricted key can be used by anyone for any enabled Google API on your bill.",
  },
  "supabase-anon": {
    title: "Supabase anon key",
    status: "pass",
    severity: "info",
    weight: 0,
    summary: "Your Supabase anon (public) key is in the frontend. That's expected.",
    why: "The anon key is meant to be public. It's only safe if Row Level Security is turned on for every table, because it's the policies that decide what a visitor can read and write.",
  },
  firebase: {
    title: "Firebase config",
    status: "info",
    severity: "info",
    weight: 0,
    summary: "Firebase web config found. This is normal and meant to be public.",
    why: "The Firebase web config identifies your project. Your data is protected by Firebase Security Rules, not by hiding this config.",
  },
};

function fixStepsFor(type: SecretType, platform: PlatformInfo): string[] {
  const meta = META[type];
  if (type === "supabase-anon") {
    return [
      "In Supabase, open Table Editor and check every table shows \"RLS enabled\".",
      "For each table, add policies so users can only read and write their own rows (e.g. using auth.uid() = user_id).",
    ];
  }
  if (type === "firebase") {
    return ["Check your Firestore and Storage Security Rules don't allow \"read, write: if true\"."];
  }
  if (type === "google") {
    return [
      "Open console.cloud.google.com > APIs & Services > Credentials and click the key.",
      "Under Application restrictions choose \"Websites\" and add only your own domains.",
      "Under API restrictions allow only the APIs this key needs.",
    ];
  }
  return [
    `Rotate the key now: create a new one at ${meta.rotateAt} and delete the old one. Removing it from the code is not enough, because old builds and caches still contain it.`,
    `Move the code that uses this key into ${serverSideHome(platform)}, and have the frontend call that instead.`,
    envVarHint(platform),
    "Redeploy, then scan again to confirm it's gone.",
  ];
}

export function runSecretChecks(findings: SecretFinding[], platform: PlatformInfo): CheckResult[] {
  const byType = new Map<SecretType, SecretFinding[]>();
  for (const f of findings) byType.set(f.type, [...(byType.get(f.type) || []), f]);

  const checks: CheckResult[] = [];
  for (const [type, list] of byType) {
    const meta = META[type];
    checks.push({
      id: `secret-${type}`,
      category: "secrets",
      title: meta.title,
      status: meta.status,
      severity: meta.severity,
      weight: meta.weight,
      summary: meta.summary,
      why: meta.why,
      fix: fixStepsFor(type, platform),
      evidence: list.slice(0, 5).map((f) => `${f.masked} in ${f.source}`),
    });
  }

  const hasRealSecret = checks.some((c) => c.status === "fail");
  if (!hasRealSecret) {
    checks.unshift({
      id: "secret-none",
      category: "secrets",
      title: "Secret keys in your JavaScript",
      status: "pass",
      severity: "critical",
      weight: 25,
      summary: "No secret API keys found in the JavaScript we checked.",
      why: "Secret keys in frontend code can be copied by anyone who opens DevTools.",
      fix: [],
    });
  }
  return checks;
}
