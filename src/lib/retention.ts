// How long reports are kept before the hourly cleanup deletes them. Shared by the cleanup
// and the wording on reports, so what users are told always matches what happens.

/** Free reports (logged out, or a free account, not paid for). */
export const FREE_REPORT_HOURS = 24;
/** A one-off paid report unlock, for an account that isn't (or isn't currently) Pro or the owner. */
export const KEPT_REPORT_DAYS = 30;

/**
 * When this report will be deleted. `kept` is `false` for the free (hourly) rule, or the number
 * of days to keep it: KEPT_REPORT_DAYS for a paid unlock, or the owner's Pro-days setting for a
 * Pro or owner account's own report (so "kept days" always matches what the owner set in /admin).
 */
export function deletesAt(createdAt: string, kept: false | number): Date {
  const ms = kept === false ? FREE_REPORT_HOURS * 3_600_000 : kept * 86_400_000;
  return new Date(new Date(createdAt).getTime() + ms);
}
