import { Icon } from "./Icon";
import { Tag } from "./Tag";

/** Red box at the top of a report when a critical secret is exposed: what happened and what to do now. */
export function CriticalAlert({
  heading,
  children,
  steps,
}: {
  heading: string;
  children: React.ReactNode;
  steps?: React.ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col gap-4 rounded-md border-2 border-status-fail bg-status-fail-bg p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <Icon name="alert" className="h-5 w-5 text-status-fail" />
        <Tag type="critical">Critical</Tag>
      </div>
      <h2 className="text-h2 font-semibold text-status-fail">{heading}</h2>
      <div className="text-body text-text-primary">{children}</div>
      {steps && (
        <div>
          <p className="text-small font-semibold text-text-primary">Do this now</p>
          <div className="mt-2">{steps}</div>
        </div>
      )}
    </div>
  );
}
