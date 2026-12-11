"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { useLoggedIn } from "@/lib/use-logged-in";

/**
 * "Scan free" for people with an account; "Sign up free" straight to sign-up for everyone else,
 * since scanning needs an account. After signing up they land on the scan box.
 */
export function ScanLink({ label }: { label: string }) {
  const loggedIn = useLoggedIn();
  const signUp = loggedIn === false;
  return (
    <Link
      href={signUp ? "/signup?next=/" : "/#scan"}
      // Google and email-link sign-ups come back through /auth/callback, which reads this.
      onClick={signUp ? () => (document.cookie = "verisite_next=/; path=/auth; max-age=3600; samesite=lax") : undefined}
      className={buttonClasses({ variant: "secondary", size: "lg" })}
    >
      {signUp ? "Sign up free" : label}
    </Link>
  );
}
