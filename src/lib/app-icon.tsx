import { ImageResponse } from "next/og";

// ImageResponse draws outside the browser, so it can't read our CSS variables: these are the
// token values for --color-text-primary and --color-bg-page.
const INK = "#111111";
const PAGE = "#ffffff";

/**
 * The home-screen icon: the Verisite tick on a dark square. `maskable` leaves the safe margin
 * Android needs when it crops icons into circles or squircles.
 */
export function appIcon(size: number, maskable = false): ImageResponse {
  const tick = Math.round(size * (maskable ? 0.42 : 0.56));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: INK,
          borderRadius: maskable ? 0 : Math.round(size * 0.2),
        }}
      >
        <svg width={tick} height={tick} viewBox="0 0 16 16" fill="none" stroke={PAGE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8.5l3 3 7-7" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
