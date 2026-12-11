export type CheckStatus = "pass" | "warn" | "fail" | "info";
export type CheckCategory = "seo" | "security" | "secrets";
export type Severity = "critical" | "high" | "medium" | "low" | "info";

export interface CheckResult {
  id: string;
  category: CheckCategory;
  title: string;
  status: CheckStatus;
  severity: Severity;
  /** Points this check is worth in its score. 0 for info-only checks. */
  weight: number;
  /** One or two sentences: what we found on this site. */
  summary: string;
  /** Why it matters, in plain English. */
  why: string;
  /** Concrete steps to fix it. Empty when the check passed. */
  fix: string[];
  /** Short supporting details, e.g. masked secrets or header values. Never full secrets. */
  evidence?: string[];
}

export interface PlatformInfo {
  /** AI builder, if we can tell: Lovable, Bolt, Replit, Base44 */
  builder: string | null;
  /** Framework: Next.js or Vite + React */
  framework: string | null;
  /** Hosting: Vercel or Netlify */
  host: string | null;
  /** Human-readable "Lovable, Vite + React, hosted on Netlify" */
  label: string;
}

export interface FetchedResponse {
  url: string;
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  truncated: boolean;
  redirects: string[];
}

export interface ScanReport {
  url: string;
  finalUrl: string;
  platform: PlatformInfo;
  checks: CheckResult[];
  seoScore: number;
  securityScore: number;
  seoGrade: Grade;
  securityGrade: Grade;
  jsFilesScanned: number;
  scannedAt: string;
}

export type Grade = "A" | "B" | "C" | "D" | "F";
