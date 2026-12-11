import type { Metadata } from "next";
import { AuthCard } from "../login/AuthCard";

export const metadata: Metadata = {
  title: "Set a new password",
  robots: { index: false, follow: false },
};

// Reached from the reset email via /auth/callback, which logs the person in first.
// The proxy sends anyone without that session back to /login.
export default function ResetPasswordPage() {
  return <AuthCard mode="reset" heading="New password" />;
}
