import type { MetadataRoute } from "next";

/**
 * Makes Verisite installable: "Add to Home Screen" on phones, "Install" in desktop Chrome and Edge.
 * Opens full-screen like an app, starting on the scan box. Colours are the token hex values
 * (globals.css), because the browser reads them raw.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Verisite: SEO and security check",
    short_name: "Verisite",
    description: "See what Google and hackers see on your AI-built app, with fixes.",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["developer", "productivity", "utilities"],
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
