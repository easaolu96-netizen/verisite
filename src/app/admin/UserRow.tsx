import type { AdminUser } from "@/lib/admin-users";
import { Tag } from "@/components/ui/Tag";
import { UserActions } from "./UserActions";

const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const when = (iso: string | null) => (iso ? `${WHEN.format(new Date(iso))} UTC` : "Never");

/** One account in the owner's users list: who, plan, status, activity, and the buttons. */
export function UserRow({ user: u }: { user: AdminUser }) {
  return (
    <li className="flex flex-col gap-3 p-4 lg:flex-row lg:items-start lg:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-all text-body font-semibold text-text-primary">{u.email || "(no email)"}</span>
          {u.admin ? <Tag type="info">Owner</Tag> : <Tag type="info">{u.plan === "pro" ? "Pro" : "Free"}</Tag>}
          {u.disabled && <span className="rounded-sm bg-status-fail-bg px-2 py-0.5 text-small font-semibold text-status-fail">Disabled</span>}
        </div>
        <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-small sm:grid-cols-2">
          <div className="flex gap-1">
            <dt className="text-text-secondary">Last login:</dt>
            <dd className="text-text-primary">{when(u.lastLoginAt)}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-text-secondary">Last IP:</dt>
            <dd className="font-mono text-text-primary">{u.lastIp ?? "Not recorded"}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-text-secondary">Scans:</dt>
            <dd className="tabular-nums text-text-primary">
              {u.scans}
              {u.lastScanAt ? `, last ${when(u.lastScanAt)}` : ""}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-text-secondary">Joined:</dt>
            <dd className="text-text-primary">{when(u.createdAt)}</dd>
          </div>
        </dl>
      </div>
      {!u.admin && <UserActions userId={u.id} email={u.email} disabled={u.disabled} subscribed={u.subscribed} />}
    </li>
  );
}
