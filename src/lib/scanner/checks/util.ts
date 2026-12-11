/** A small fetched file (robots.txt, sitemap.xml, probes). */
export interface TextFile {
  url: string;
  status: number;
  contentType: string;
  body: string;
}

/**
 * Single-page apps answer every path with their index.html and a 200 status.
 * We use this to tell "the file really exists" apart from "the app's fallback page".
 */
export function looksLikeHtml(file: Pick<TextFile, "contentType" | "body">): boolean {
  if (file.contentType.toLowerCase().includes("text/html")) return true;
  const start = file.body.trimStart().slice(0, 200).toLowerCase();
  return start.startsWith("<!doctype html") || start.startsWith("<html") || start.startsWith("<head");
}

/** Show the first 6 and last 4 characters only. The full value must never be stored. */
export function maskSecret(value: string): string {
  if (value.length <= 12) return `${value.slice(0, 3)}…`;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}
