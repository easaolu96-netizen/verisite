"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UrlInput, type UrlInputError } from "@/components/ui/UrlInput";
import { ProgressStep } from "@/components/ui/ProgressStep";
import { Turnstile, TURNSTILE_ON } from "@/components/Turnstile";
import { checkLoggedIn, useAccount } from "@/lib/use-logged-in";
import { logOut } from "@/app/login/actions";

// Shown as a checklist while the scan runs. They match what the server does, in order,
// so a slow scan reads as progress instead of a frozen button.
const STEPS = [
  "Loading your page",
  "Reading robots.txt and sitemap.xml",
  "Checking HTTPS and security headers",
  "Looking for exposed .env and .git files",
  "Searching your JavaScript for secret keys",
  "Scoring and writing the report",
];

/**
 * The API's message says what went wrong; the status says whose problem it is, which
 * decides the heading, the colour and whether the field itself is marked wrong.
 */
function scanError(
  status: number,
  message: string,
  code?: string,
): UrlInputError {
  if (code === "turnstile")
    return { heading: "Quick check failed", message, tone: "warning" };
  if (status === 400)
    return { heading: "We can't scan that link", message, fieldInvalid: true };
  if (status === 422) return { heading: "We couldn't load that site", message };
  if (status === 429)
    return { heading: "Scan limit reached", message, tone: "warning" };
  if (status === 403) return { heading: "Account disabled", message };
  return { heading: "Something went wrong on our side", message };
}

// The link someone typed before being sent to sign up, so it's waiting when they come back.
// localStorage, not sessionStorage: the email confirmation link opens in a new tab.
const PENDING_URL = "verisite:pending-url";

/** Off to sign up, keeping what they typed. The cookie makes the Google and email-link return trip
 * (/auth/callback) land back here; the server only accepts it if it's on its short allow list. */
function goSignUp(router: ReturnType<typeof useRouter>, url: string) {
  if (url) localStorage.setItem(PENDING_URL, url);
  document.cookie = "verisite_next=/; path=/auth; max-age=3600; samesite=lax";
  router.push("/signup?next=/");
}

export function ScanForm() {
  const router = useRouter();
  // Scanning needs an account. Logged-out visitors get a sign-up button instead of a scan that would fail.
  const account = useAccount();
  const loggedIn = account === null ? null : account !== false;
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<UrlInputError | null>(null);
  // Cloudflare bot-check token. Single use, so the widget is reset after each failed scan.
  // Kept in a ref too, so a submit that is waiting for the check sees the token the moment it arrives.
  const [token, setToken] = useState("");
  const tokenRef = useRef("");
  const [resetKey, setResetKey] = useState(0);
  const [checking, setChecking] = useState(false);
  const onToken = (t: string) => {
    tokenRef.current = t;
    setToken(t);
  };

  /** The check runs by itself and takes a few seconds. Wait for it rather than send no token. */
  async function waitForToken(ms: number): Promise<string> {
    const end = Date.now() + ms;
    while (!tokenRef.current && Date.now() < end)
      await new Promise((r) => setTimeout(r, 200));
    return tokenRef.current;
  }

  useEffect(() => {
    const pending = localStorage.getItem(PENDING_URL);
    if (!pending) return;
    localStorage.removeItem(PENDING_URL);
    // Reading browser storage has to wait until after the first render (no storage on the server).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(pending);
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(
      () => setStep((s) => Math.min(s + 1, STEPS.length - 1)),
      2200,
    );
    return () => clearInterval(timer);
  }, [loading]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || checking) return;
    // An account comes first. If the answer hasn't arrived yet, ask now rather than guess.
    if (!(loggedIn ?? (await checkLoggedIn()))) {
      goSignUp(router, url.trim());
      return;
    }
    if (!url.trim()) {
      setError({
        message: "Paste your app's link first, for example myapp.lovable.app",
        fieldInvalid: true,
      });
      inputRef.current?.focus();
      return;
    }
    setError(null);
    let turnstileToken = token;
    if (TURNSTILE_ON && !turnstileToken) {
      setChecking(true);
      turnstileToken = await waitForToken(15_000);
      setChecking(false);
      if (!turnstileToken) {
        setError({
          heading: "Quick check not finished",
          message:
            "Cloudflare is still checking you're human. If a box appears under the link, tick it, then scan again.",
          tone: "warning",
        });
        return;
      }
    }
    setStep(0);
    setLoading(true);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, turnstileToken }),
      });
      // A token works once: get a fresh one ready for the next scan.
      tokenRef.current = "";
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 && data.code === "login") {
        // The login cookie was there but the session had expired.
        goSignUp(router, url.trim());
        return;
      }
      if (!res.ok || !data.id) {
        setError(
          scanError(
            res.status,
            data.error || "The scan failed. Try again.",
            data.code,
          ),
        );
        setLoading(false);
        setResetKey((k) => k + 1);
        return;
      }
      setStep(STEPS.length - 1);
      router.push(`/report/${data.id}`);
    } catch {
      setError({
        heading: "No connection",
        message:
          "Couldn't reach Verisite. Check your internet connection and try again.",
      });
      setLoading(false);
      setResetKey((k) => k + 1);
    }
  }

  return (
    <div className="w-full">
      <form onSubmit={onSubmit} className="w-full" noValidate>
        <UrlInput
          id="scan-url"
          label="Your app's link"
          hideLabel
          error={error}
          loading={loading || checking}
          buttonLabel={loggedIn ? "Scan free" : "Sign up to scan"}
          loadingLabel={checking ? "Checking..." : "Scanning..."}
          inputProps={{
            ref: inputRef,
            inputMode: "url",
            autoComplete: "url",
            autoCapitalize: "none",
            spellCheck: false,
            placeholder: "myapp.lovable.app",
            value: url,
            onChange: (e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            },
          }}
        />

        {loggedIn && <Turnstile onToken={onToken} resetKey={resetKey} />}

        {/* Figma "Scanning" screen, shown in place under the form while /api/scan runs. */}
        {loading && (
          <section
            className="mt-4 flex flex-col gap-4"
            aria-label="Scan progress"
          >
            <p className="text-small text-text-secondary">
              Scanning{" "}
              <span className="break-all font-semibold text-text-primary">
                {url.trim()}
              </span>
              . Keep this tab open.
            </p>
            <ol
              className="rounded-md border border-border-default bg-bg-subtle px-4 py-2"
              aria-live="polite"
            >
              {STEPS.map((label, i) => (
                <ProgressStep
                  key={label}
                  state={i < step ? "done" : i === step ? "active" : "pending"}
                >
                  {label}
                </ProgressStep>
              ))}
            </ol>
          </section>
        )}
      </form>
      {/* A login stays on until they log out, so say whose scan this is: nobody should think
          they're scanning without an account when they're really logged in. */}
      {account && (
        <form
          action={logOut}
          className="mt-2 flex flex-wrap items-center gap-x-2 text-small text-text-secondary"
        >
          <span>
            Scanning as{" "}
            <span className="break-all font-semibold text-text-primary">
              {account.email}
            </span>
            {account.owner ? " (owner, no limit)" : ""}
          </span>
          <button
            type="submit"
            className="font-semibold text-accent-default hover:text-accent-hover"
          >
            Log out
          </button>
        </form>
      )}
    </div>
  );
}
