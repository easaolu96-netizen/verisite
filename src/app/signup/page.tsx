import type { Metadata } from "next";
import { AuthCard } from "../login/AuthCard";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: true },
};

export default function SignupPage() {
  return (
    <AuthCard
      mode="signup"
      heading="Create an account"
      intro="Free. Takes a minute."
      switchText="Already have an account?"
      switchHref="/login"
      switchLabel="Log in"
    />
  );
}
