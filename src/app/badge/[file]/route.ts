import { getScan } from "@/lib/scans";
import { badgeSvg, earnsBadge } from "@/lib/badge";

const FILE_RE = /^([0-9a-f-]{36})\.svg$/i;

/**
 * GET /badge/{scanId}.svg
 * The "Passed by Verisite" badge site owners embed, linking to their report.
 * Only sites graded B or higher on both scores get one; anything else is a 404.
 */
export async function GET(_request: Request, { params }: RouteContext<"/badge/[file]">) {
  const { file } = await params;
  const id = FILE_RE.exec(file)?.[1];
  const scan = id ? await getScan(id).catch(() => null) : null;
  if (!scan || !earnsBadge(scan.seoGrade, scan.securityGrade)) {
    return new Response("No badge for this scan.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  return new Response(badgeSvg(scan.seoGrade, scan.securityGrade), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // A scan never changes, so other sites can cache the badge for a day.
      "Cache-Control": "public, max-age=86400",
      // Opened directly, an SVG is a document: allow no scripts or outside loads.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
