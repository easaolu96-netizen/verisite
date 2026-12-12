// Inline SVG icons, same glyphs as the "Icon/*" components in Figma.
// They draw with currentColor, so colour comes from a text-* class on the icon or its parent.

const PATHS = {
  check: <path d="M3 8.5l3 3L13 4.5" />,
  x: <path d="M4 4l8 8M12 4l-8 8" />,
  warn: <path d="M8 3v6M8 12.5v.5" />,
  info: <path d="M8 7v5M8 3.5v.5" />,
  lock: (
    <g strokeWidth={1.6}>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </g>
  ),
  globe: (
    <g strokeWidth={1.4}>
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c1.6 1.8 2.4 3.8 2.4 6S9.6 12.2 8 14C6.4 12.2 5.6 10.2 5.6 8S6.4 3.8 8 2z" />
    </g>
  ),
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
  chevron: <path d="M4 6l4 4 4-4" />,
  copy: (
    <g strokeWidth={1.6}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" />
    </g>
  ),
  download: <path d="M8 2.5v8M4.5 7.5L8 11l3.5-3.5M3 13.5h10" />,
  link: <path strokeWidth={1.7} d="M6.5 9.5l3-3M7 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M9 11.5l-1 1a2.5 2.5 0 0 1-3.5-3.5l1-1" />,
  spinner: <path d="M8 2a6 6 0 1 1-6 6" />,
  arrow: <path d="M3 8h10M9 4l4 4-4 4" />,
  eye: (
    <g strokeWidth={1.5}>
      <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </g>
  ),
  "eye-off": (
    <g strokeWidth={1.5}>
      <path d="M6.6 3.7A6.4 6.4 0 0 1 8 3.5c4 0 6.5 4.5 6.5 4.5a11 11 0 0 1-1.9 2.4M4.2 4.9C2.5 6.1 1.5 8 1.5 8S4 12.5 8 12.5c1.2 0 2.3-.4 3.2-1M6.6 6.6a2 2 0 0 0 2.8 2.8M2 2l12 12" />
    </g>
  ),
  // Bottom tab bar on phones.
  scan: (
    <g strokeWidth={1.6}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </g>
  ),
  report: (
    <g strokeWidth={1.5}>
      <path d="M4 1.8h5.5L12.5 5v9.2H4z" />
      <path d="M9.5 1.8V5h3M6 8.2h4.5M6 10.8h4.5" />
    </g>
  ),
  tag: (
    <g strokeWidth={1.5}>
      <path d="M2 8.6V2.5h6.1L14 8.4 8.4 14z" />
      <circle cx="5.2" cy="5.7" r="1" />
    </g>
  ),
  about: (
    <g strokeWidth={1.5}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 7.2v4M8 4.8v.2" />
    </g>
  ),
  user: (
    <g strokeWidth={1.5}>
      <circle cx="8" cy="5.5" r="3" />
      <path d="M2.5 14.2c.7-2.7 2.9-4.2 5.5-4.2s4.8 1.5 5.5 4.2" />
    </g>
  ),
  mail: (
    <g strokeWidth={1.6}>
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
      <path d="M2.5 4.5L8 9l5.5-4.5" />
    </g>
  ),
  alert: (
    <g>
      <path strokeWidth={1.6} d="M8 2.2L14.5 13.5h-13z" />
      <path d="M8 6.5v3.2M8 11.6v.1" />
    </g>
  ),
  whatsapp: (
    <g>
      <path strokeWidth={1.3} d="M8 1.6a6.3 6.3 0 0 0-5.5 9.5l-.9 3.3 3.3-.9A6.3 6.3 0 1 0 8 1.6z" />
      <path
        stroke="none"
        fill="currentColor"
        d="M5.7 4.9c.2-.2.5-.2.7.1l.6 1.2c.1.2.1.5-.1.7l-.4.4c.4.9 1.1 1.5 1.9 1.9l.4-.4c.2-.2.5-.2.7-.1l1.2.6c.3.1.3.5.1.7l-.5.5c-.4.4-1 .5-1.5.3-1.6-.6-2.9-1.9-3.5-3.5-.2-.5-.1-1.1.3-1.5z"
      />
    </g>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${name === "spinner" ? "animate-spin " : ""}shrink-0 ${className}`}
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  );
}
