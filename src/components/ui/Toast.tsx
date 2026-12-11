import { Icon } from "./Icon";

/** Small confirmation at the bottom of the screen, e.g. "Link copied". */
export function Toast({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {show && (
        <div className="flex items-center gap-2 rounded-md bg-text-primary px-4 py-3 text-small font-semibold text-bg-page shadow-card">
          <Icon name="check" />
          {children}
        </div>
      )}
    </div>
  );
}
