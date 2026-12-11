"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NEXT_COOKIE, safeNext } from "@/lib/auth-next";
import { supabaseConfigured, supabaseServer } from "@/lib/supabase/server";
import { TURNSTILE_FAILED, verifyTurnstile } from "@/lib/turnstile";
import { clientIp } from "@/lib/rate-limit";
import { recordActivity } from "@/lib/viewer";
import { TOO_MANY, hashForKey, overLimit, type LimitedAction } from "@/lib/attempts";
import { MIN_PASSWORD, passwordProblem } from "@/lib/password";

export type AuthState =
  | { status: "idle" }
  | { status: "sent"; email: string; message: string }
  | { status: "error"; error: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Built from our own configured URL, never the Host header, so a spoofed header can't redirect emails or Google elsewhere. */
function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function notConfigured(email?: string): AuthState {
  return {
    status: "error",
    error:
      process.env.NODE_ENV === "development"
        ? "Dev only: Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
        : "Logging in is unavailable right now. Try again in a minute.",
    email,
  };
}

/** Email, the bot check, the hourly attempt cap and Supabase being set up: what every form here checks first. */
async function precheck(formData: FormData, action: "login" | "signup" | "reset"): Promise<{ email: string; ip: string; error?: AuthState }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const ip = clientIp(await headers());
  if (!EMAIL_RE.test(email)) return { email, ip, error: { status: "error", error: "Enter a valid email address.", email } };
  if (!(await verifyTurnstile(formData.get("cf-turnstile-response"), ip))) {
    return { email, ip, error: { status: "error", error: TURNSTILE_FAILED, email } };
  }
  // Per IP, and for logins per email too, so guessing one account's password from many networks is capped.
  const checks: [LimitedAction, string][] = [[action, ip]];
  if (action === "login") checks.push(["login-email", hashForKey(email)]);
  const over = await Promise.all(checks.map(([a, who]) => overLimit(a, who)));
  if (over.some(Boolean)) return { email, ip, error: { status: "error", error: TOO_MANY, email } };
  if (!supabaseConfigured()) return { email, ip, error: notConfigured(email) };
  return { email, ip };
}

/** Supabase's error codes, in words people understand. */
function authError(err: { status?: number; code?: string; message: string }, email: string): AuthState {
  const code = err.code ?? "";
  let error = "Something went wrong. Try again.";
  if (err.status === 429 || code === "over_email_send_rate_limit") error = "Too many attempts. Wait a few minutes and try again.";
  // Accounts made with Google have no password, so a password login fails for them too.
  else if (code === "invalid_credentials") error = "Wrong email or password. Signed up with Google? Use Continue with Google.";
  // Supabase couldn't hand the email to its mail server (for example the sender domain isn't verified yet).
  else if (/sending .*email/i.test(err.message)) {
    console.error("[auth] email not sent:", err.status, code, err.message);
    error = "We couldn't send the email right now. Try again later, or use Continue with Google.";
  }
  else if (code === "email_not_confirmed") error = "Confirm your email first. Check your inbox for the link.";
  else if (code === "user_banned") error = "This account has been disabled.";
  else if (code === "weak_password") error = `Choose a stronger password: at least ${MIN_PASSWORD} characters.`;
  else if (code === "user_already_exists" || code === "email_exists") error = "An account with this email already exists. Log in instead.";
  else console.error("[auth]", err.status, code, err.message);
  return { status: "error", error, email };
}

export async function logIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, ip, error } = await precheck(formData, "login");
  if (error) return error;
  const password = String(formData.get("password") ?? "");
  if (!password) return { status: "error", error: "Enter your password.", email };

  const supabase = await supabaseServer();
  const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
  if (err) return authError(err, email);
  await recordActivity(data.user.id, ip, { login: true });
  redirect(safeNext(String(formData.get("next") ?? "")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, ip, error } = await precheck(formData, "signup");
  if (error) return error;
  const password = String(formData.get("password") ?? "");
  const weak = passwordProblem(password);
  if (weak) return { status: "error", error: weak, email };

  const supabase = await supabaseServer();
  const { data, error: err } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (err) return authError(err, email);
  // With email confirmation on, Supabase answers "ok" for an address that already has an
  // account but gives it no identities. Say so, rather than promise an email that never comes.
  if (data.user && data.user.identities?.length === 0) {
    return { status: "error", error: "An account with this email already exists. Log in instead.", email };
  }
  if (data.session && data.user) {
    // Email confirmation is off in Supabase: they're logged in already.
    await recordActivity(data.user.id, ip, { login: true });
    redirect(safeNext(String(formData.get("next") ?? "")));
  }
  return { status: "sent", email, message: "Confirm your email to finish. We sent you a link." };
}

export async function sendPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, error } = await precheck(formData, "reset");
  if (error) return error;
  const supabase = await supabaseServer();
  const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/callback` });
  if (err && (err.status === 429 || err.code === "over_email_send_rate_limit")) return authError(err, email);
  if (err) console.error("[auth] reset", err.status, err.code, err.message);
  // After the link is clicked, the callback sends them to set a new password.
  (await cookies()).set(NEXT_COOKIE, "/reset-password", { httpOnly: true, sameSite: "lax", path: "/auth", maxAge: 60 * 60 });
  // Same answer whether or not the account exists, so this form can't be used to find out who has one.
  return { status: "sent", email, message: "If there's an account for this email, a reset link is on its way." };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const weak = passwordProblem(password);
  if (weak) return { status: "error", error: weak };
  if (!supabaseConfigured()) return notConfigured();

  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "error", error: "This reset link has expired. Ask for a new one." };
  const { error: err } = await supabase.auth.updateUser({ password });
  if (err) return authError(err, data.user.email ?? "");
  redirect("/dashboard");
}

export async function logOut() {
  if (supabaseConfigured()) {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}
