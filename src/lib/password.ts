/** Password rules, shared by the forms (hint text) and the server (the real check). */
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72; // Supabase hashes with bcrypt, which ignores anything past 72 bytes.

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters.`;
  return null;
}
