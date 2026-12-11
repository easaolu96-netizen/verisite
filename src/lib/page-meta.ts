import type { Metadata } from "next";

/**
 * Title, description, canonical URL and link-preview text for a public page, in one call.
 * Next.js doesn't copy a page's title into og:title, so without this every page would share the home page's preview text.
 * The preview image is app/opengraph-image.tsx. It's listed here by hand because a page that sets
 * openGraph replaces the image Next.js would otherwise add from that file (only the home page kept it).
 */
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Verisite: paste your app link, see what Google and hackers can see." };

export function pageMeta({ title, description, path }: { title?: string; description: string; path: string }): Metadata {
  const ogTitle = title ? `${title} | Verisite` : "Verisite: SEO and security check for AI-built apps";
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { title: ogTitle, description, url: path, siteName: "Verisite", type: "website", locale: "en_NG", images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: ogTitle, description, images: [OG_IMAGE.url] },
  };
}
