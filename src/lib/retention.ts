// How long reports are kept before the hourly cleanup deletes them. Shared by the cleanup
// and the wording on reports, so what users are told always matches what happens.

/** Free reports (logged out, or a free account, not paid for). */
export const FREE_REPORT_HOURS = 24;
/** Pro, owner and paid-for reports. */
export const KEPT_REPORT_DAYS = 30;

/** When this report will be deleted. Pass whether it is kept for the longer period. */
export function deletesAt(createdAt: string, kept: boolean): Date {
  const ms = kept ? KEPT_REPORT_DAYS * 86_400_000 : FREE_REPORT_HOURS * 3_600_000;
  return new Date(new Date(createdAt).getTime() + ms);
}
