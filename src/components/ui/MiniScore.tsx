import { gradeFor } from "@/lib/scanner/scoring";
import { tone } from "./ScoreCard";

/** Figma "Mini score": label, number and grade letter in one small chip, for lists. */
export function MiniScore({ label, score }: { label: string; score: number }) {
  const t = tone(score);
  return (
    <div className="flex min-w-[112px] items-center justify-between gap-2 rounded-sm border border-border-default px-2 py-1">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      <span className="flex items-center gap-1">
        <span className={`text-small font-semibold tabular-nums ${t.text}`}>{score}</span>
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-sm text-xs font-bold ${t.bg} ${t.text}`}
          aria-label={`Grade ${gradeFor(score)}`}
        >
          {gradeFor(score)}
        </span>
      </span>
    </div>
  );
}
