/**
 * Response headers for every page. Verisite tells other sites to set these, so it sets them too
 * (and passes its own scan). Kept in one place so next.config.ts and the tests read the same list.
 */

/**
 * Next.js puts small inline scripts in every page to start React, so script-src needs
 * 'unsafe-inline'. Nonces would remove that, but they force every page to render per request,
 * which loses the static pages. The policy still blocks scripts from any other site.
 */
const TURNSTILE = "https://challenges.cloudflare.com";

export function contentSecurityPolicy({ dev, supabaseUrl }: { dev: boolean; supabaseUrl?: string }): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : "";
  const directives = [
    "default-src 'self'",
    // Dev mode needs eval for React's debugging tools; production never gets it.
    // Cloudflare Turnstile (the bot check on forms) loads its script and frame from one fixed host.
    `script-src 'self' 'unsafe-inline' ${TURNSTILE}${dev ? " 'unsafe-eval'" : ""}`,
    `frame-src ${TURNSTILE}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // The browser only talks to our own server and Supabase (login session refresh).
    `connect-src 'self'${supabase ? ` ${supabase} ${supabase.replace("https://", "wss://")}` : ""}${dev ? " ws:" : ""}`,
    // Without JavaScript, the unlock form posts and is redirected to Paystack's checkout.
    "form-action 'self' https://checkout.paystack.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ];
  return directives.join("; ");
}

export function securityHeaders(opts: { dev: boolean; supabaseUrl?: string }): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(opts) },
    // Two years. Browsers only honour it over HTTPS, so it's harmless on localhost.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ];
}
