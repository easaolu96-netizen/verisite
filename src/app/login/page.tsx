import type { Metadata } from "next";
import { AuthCard } from "./AuthCard";

export const metadata: Metadata = {
  title: "Log in",
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return <AuthCard mode="login" heading="Log in" switchText="New here?" switchHref="/signup" switchLabel="Create an account" />;
}
