"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TextField } from "@/components/ui/TextField";
import { Turnstile, TURNSTILE_ON } from "@/components/Turnstile";
import { MIN_PASSWORD } from "@/lib/password";
import { logIn, sendPasswordReset, signUp, updatePassword, type AuthState } from "./actions";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const ACTIONS = { login: logIn, signup: signUp, forgot: sendPasswordReset, reset: updatePassword };
const BUTTON = { login: "Log in", signup: "Create account", forgot: "Send reset link", reset: "Save new password" };

const QUERY_ERRORS: Record<string, string> = {
  link: "That link expired or was already used. Try again.",
  disabled: "This account has been disabled.",
  google: "Google sign-in didn't finish. Try again.",
};

export function LoginForm({ mode }: { mode: AuthMode }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(ACTIONS[mode], { status: "idle" });
  const searchParams = useSearchParams();
  // Checked again on the server; anything not on the allow list goes to the dashboard.
  const next = searchParams.get("next");
  const queryError = QUERY_ERRORS[searchParams.get("error") ?? ""] ?? null;

  // A bot-check token works once. The form data (with this token) is read when the form is
  // submitted, so asking for a fresh token straight away readies the next attempt.
  const [resetKey, setResetKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  // Cloudflare's check runs by itself for a few seconds. Until it has passed the button waits,
  // so nobody gets "couldn't confirm you're human" just for being quick.
  const [botToken, setBotToken] = useState("");
  // If Cloudflare never answers (an ad blocker, a bad connection), don't trap them: after 15 s
  // the button works again and the server says plainly what's wrong if the check is still missing.
  const [gaveUpWaiting, setGaveUpWaiting] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGaveUpWaiting(true), 15_000);
    return () => clearTimeout(t);
  }, []);
  const checkReady = !TURNSTILE_ON || mode === "reset" || Boolean(botToken) || gaveUpWaiting;

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-2 rounded-md border border-border-default bg-bg-subtle p-4 sm:p-6" role="status">
        <p className="flex items-center gap-2 text-h3 font-semibold text-text-primary">
          <Icon name="mail" className="h-5 w-5" />
          Check your email
        </p>
        <p className="text-small text-text-secondary">{state.message} Not there? Check spam.</p>
      </div>
    );
  }

  const error = state.status === "error" ? state.error : queryError;
  const email = state.status === "error" ? state.email : undefined;
  const withEmail = mode !== "reset";
  const withPassword = mode !== "forgot";

  return (
    <form action={action} onSubmit={() => setResetKey((k) => k + 1)} className="flex flex-col gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {withEmail && (
        <TextField
          id="email"
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@gmail.com"
          required
          disabled={pending}
          // React resets the form after the action runs. Put back what they typed when it failed.
          key={email ?? "idle"}
          defaultValue={email}
          error={withPassword ? null : error}
        />
      )}
      {withPassword && (
        <TextField
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          label={mode === "reset" ? "New password" : "Password"}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "login" ? undefined : MIN_PASSWORD}
          hint={mode === "login" ? undefined : `At least ${MIN_PASSWORD} characters`}
          required
          disabled={pending}
          error={error}
          // Next to the label, so it's seen before typing, not only after a wrong password.
          labelAside={
            mode === "login" && (
              <Link href="/forgot-password" className="text-small font-semibold text-accent-default hover:text-accent-hover">
                Forgot password?
              </Link>
            )
          }
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              aria-controls="password"
              className="flex h-10 w-10 items-center justify-center rounded-md text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-default"
            >
              <Icon name={showPassword ? "eye-off" : "eye"} className="h-5 w-5" />
            </button>
          }
        />
      )}
      {mode !== "reset" && <Turnstile onToken={setBotToken} resetKey={resetKey} />}
      <Button type="submit" size="lg" loading={pending} disabled={!checkReady} className="w-full">
        {pending ? "Please wait..." : checkReady ? BUTTON[mode] : "Checking you're human..."}
      </Button>
    </form>
  );
}
