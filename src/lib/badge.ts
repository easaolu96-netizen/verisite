import type { Grade } from "./scanner/types";

const PASSING: Grade[] = ["A", "B"];

/** The badge is only for sites graded B or higher on both SEO and security. */
export function earnsBadge(seoGrade: Grade, securityGrade: Grade): boolean {
  return PASSING.includes(seoGrade) && PASSING.includes(securityGrade);
}

// Rough width of 11px Verdana per character, so the boxes fit the text without measuring fonts.
const textWidth = (s: string) => Math.round(s.length * 6.6) + 12;

/**
 * Flat two-part badge: "Passed by Verisite" | "SEO A · Security B".
 * An SVG served from our own site, so hex colours here are the badge's fixed artwork
 * (it renders on other people's pages, where our CSS variables don't exist).
 */
export function badgeSvg(seoGrade: Grade, securityGrade: Grade): string {
  const left = "Passed by Verisite";
  const right = `SEO ${seoGrade} · Security ${securityGrade}`;
  const lw = textWidth(left);
  const rw = textWidth(right);
  const w = lw + rw;
  const label = `${left}: ${right}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${label}">
<title>${label}</title>
<rect width="${lw}" height="20" rx="3" fill="#111111"/>
<rect x="${lw - 3}" width="${rw + 3}" height="20" rx="3" fill="#15803d"/>
<rect x="${lw - 3}" width="3" height="20" fill="#15803d"/>
<g fill="#ffffff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">
<text x="${lw / 2}" y="14">${left}</text>
<text x="${lw + rw / 2}" y="14">${right}</text>
</g>
</svg>`;
}
