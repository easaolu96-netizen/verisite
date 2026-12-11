/** Emails listed in ADMIN_EMAILS (comma-separated), trimmed and lower-cased. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * The owner's accounts: listed in ADMIN_EMAILS. Logging in proves the email, because the
 * magic link only reaches its owner. Admins get every report unlocked, no scan limit,
 * and the /admin dashboard.
 */
export function isAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}
