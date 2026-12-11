import type { Metadata } from "next";
import { AuthCard } from "../login/AuthCard";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      mode="forgot"
      heading="Reset password"
      intro="We'll email you a link to set a new one."
      switchText="Remembered it?"
      switchHref="/login"
      switchLabel="Log in"
    />
  );
}
