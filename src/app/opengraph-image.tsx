import { ImageResponse } from "next/og";

// The link preview for every page (WhatsApp, X, LinkedIn, Slack). Generated at build time.
export const alt = "Verisite: paste your app link, see what Google and hackers can see.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse draws outside the browser, so it can't read our CSS variables: colours are the token values.
const INK = "#111111";
const MUTED = "#555555";
const PASS = "#15803d";
const FAIL = "#b91c1c";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#ffffff", color: INK }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 12, background: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="36" height="36" viewBox="0 0 16 16" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8.5l3 3 7-7" />
            </svg>
          </div>
          <div style={{ fontSize: 44, fontWeight: 700 }}>Verisite</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 980 }}>Paste your app link. See what Google and hackers can see.</div>
          <div style={{ fontSize: 30, color: MUTED }}>SEO and security check for Lovable, Bolt, Replit, Base44 and v0 apps.</div>
        </div>

        <div style={{ display: "flex", gap: 16, fontSize: 28, fontWeight: 700 }}>
          <div style={{ display: "flex", padding: "10px 20px", borderRadius: 8, border: `3px solid ${PASS}`, color: PASS }}>SEO A</div>
          <div style={{ display: "flex", padding: "10px 20px", borderRadius: 8, border: `3px solid ${FAIL}`, color: FAIL }}>Security F</div>
        </div>
      </div>
    ),
    size,
  );
}
