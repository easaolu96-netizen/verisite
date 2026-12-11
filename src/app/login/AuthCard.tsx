import { Suspense } from "react";
import Link from "next/link";
import { LoginForm, type AuthMode } from "./LoginForm";
import { GoogleButton } from "./GoogleButton";

/** Shared by log in, sign up, forgot password and reset password: only the words and fields differ. */
export function AuthCard({
  mode,
  heading,
  intro,
  switchText,
  switchHref,
  switchLabel,
}: {
  mode: AuthMode;
  heading: string;
  intro?: string;
  switchText?: string;
  switchHref?: string;
  switchLabel?: string;
}) {
  // Shown only once the Google provider is switched on in Supabase (see DEPLOY.md).
  const google = (mode === "login" || mode === "signup") && process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "on";
  return (
    <div className="mx-auto flex max-w-[420px] flex-col gap-6 px-4 py-10 lg:py-24">
      <div>
        <h1 className="text-display font-semibold text-text-primary">{heading}</h1>
        {intro && <p className="mt-2 text-body text-text-secondary">{intro}</p>}
      </div>
      {google && (
        <>
          <GoogleButton />
          <p className="flex items-center gap-3 text-small text-text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-border-default" />
            or
            <span className="h-px flex-1 bg-border-default" />
          </p>
        </>
      )}
      {/* useSearchParams reads the request, so it has to stream in behind a boundary. */}
      <Suspense fallback={<div className="h-[200px]" />}>
        <LoginForm mode={mode} />
      </Suspense>
      {switchHref && (
        <p className="text-small text-text-secondary">
          {switchText}{" "}
          <Link href={switchHref} className="font-semibold text-accent-default hover:text-accent-hover">
            {switchLabel}
          </Link>
        </p>
      )}
    </div>
  );
}
