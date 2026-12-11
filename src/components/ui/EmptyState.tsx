/** Figma "Empty state": dashed box with a heading, one line, and an action. */
export function EmptyState({ heading, children, action }: { heading: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-md border border-dashed border-border-default bg-bg-subtle p-6 sm:items-center sm:p-10 sm:text-center">
      <p className="text-h3 font-semibold text-text-primary">{heading}</p>
      <p className="max-w-[420px] text-small text-text-secondary">{children}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
