import "server-only";
import { runScan, type Fetcher } from "./scanner/run-scan";
import type { FetchedResponse, ScanReport } from "./scanner/types";

/**
 * A made-up Lovable app with the problems we see most often. Running the real scanner
 * on it keeps the sample report honest: every word comes from the actual checks.
 */
const ORIGIN = "https://invoice-buddy.lovable.app";

const HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>invoice-buddy</title>
    <meta name="description" content="Lovable Generated Project" />
    <meta property="og:image" content="https://lovable.dev/opengraph-image-p98pqg.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.ico" />
    <script type="module" crossorigin src="/assets/index-DkT3s9xQ.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script src="https://cdn.gpteng.co/gptengineer.js" type="module"></script>
  </body>
</html>`;

// Built at runtime so no key-shaped string sits in the source.
function fakeServiceRoleJwt(): string {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ iss: "supabase", ref: "demo", role: "service_role" })}.${"x".repeat(43)}`;
}

const sampleFetcher: Fetcher = async (url) => {
  const respond = (body: string, headers: Record<string, string>, finalUrl = url): FetchedResponse => ({
    url,
    finalUrl,
    status: 200,
    headers,
    body,
    truncated: false,
    redirects: [],
  });
  if (url === `${ORIGIN}/assets/index-DkT3s9xQ.js`) {
    return respond(`const s=createClient("https://demo.supabase.co","${fakeServiceRoleJwt()}");`, {
      "content-type": "application/javascript",
    });
  }
  if (url.startsWith("http://")) return respond(HTML, { "content-type": "text/html" }, `${ORIGIN}/`);
  // Like most single-page app hosts, every other path returns index.html.
  return respond(HTML, { "content-type": "text/html; charset=utf-8", server: "cloudflare" });
};

export async function getSampleReport(): Promise<ScanReport> {
  "use cache";
  return runScan(ORIGIN, sampleFetcher);
}
