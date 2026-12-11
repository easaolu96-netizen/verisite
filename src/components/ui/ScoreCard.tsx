import type { Grade } from "@/lib/scanner/types";

// Colour follows the score, not the letter: 75+ green, 50+ amber, below 50 red.
export function tone(score: number) {
  if (score >= 75) return { text: "text-status-pass", bg: "bg-status-pass-bg", bar: "bg-status-pass", verdict: "In good shape" };
  if (score >= 50) return { text: "text-status-warn", bg: "bg-status-warn-bg", bar: "bg-status-warn", verdict: "Needs some work" };
  return { text: "text-status-fail", bg: "bg-status-fail-bg", bar: "bg-status-fail", verdict: "Needs fixing soon" };
}

export function ScoreCard({
  label,
  score,
  grade,
  note,
  size = "lg",
}: {
  label: string;
  score: number;
  grade: Grade;
  /** e.g. "3 failed, 2 warnings" */
  note?: string;
  size?: "lg" | "sm";
}) {
  const t = tone(score);
  const big = size === "lg";
  return (
    <div className={`rounded-md border border-border-default bg-bg-page ${big ? "p-5" : "p-4"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-small font-medium text-text-secondary">{label}</p>
          <p className="mt-1 flex items-baseline gap-1">
            <span className={`${big ? "text-[48px] leading-[52px]" : "text-[36px] leading-10"} font-semibold tabular-nums tracking-tight ${t.text}`}>
              {score}
            </span>
            <span className="text-body text-text-secondary">/100</span>
          </p>
        </div>
        <div
          className={`flex ${big ? "h-14 w-14 text-[30px]" : "h-11 w-11 text-2xl"} shrink-0 items-center justify-center rounded-md font-bold ${t.bg} ${t.text}`}
          aria-label={`Grade ${grade}`}
        >
          {grade}
        </div>
      </div>
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-bg-subtle" role="presentation">
        <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${Math.max(score, 2)}%` }} />
      </div>
      <p className="mt-4 text-small">
        <span className={`font-semibold ${t.text}`}>{t.verdict}</span>
        {note && <span className="text-text-secondary"> · {note}</span>}
      </p>
    </div>
  );
}
