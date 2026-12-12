import Link from "next/link";
import { Icon } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent-default text-on-accent hover:bg-accent-hover",
  secondary: "border border-border-default bg-bg-page text-text-primary hover:bg-bg-subtle",
  ghost: "text-text-primary hover:bg-bg-subtle",
};

const SIZE: Record<ButtonSize, string> = {
  md: "h-9 px-4 text-small",
  lg: "h-12 px-6 text-body",
};

/** Class list for the Figma "Button" component, for places that need it on another element. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  className = "",
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm font-semibold whitespace-nowrap",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-default",
    "disabled:pointer-events-none disabled:opacity-45 aria-busy:cursor-wait",
    VARIANT[variant],
    SIZE[size],
    className,
  ].join(" ");
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
};

type ButtonProps = CommonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    /** Shows the spinner and keeps the button from being pressed again. */
    loading?: boolean;
  };

export function Button({ variant, size, className, loading = false, disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
    >
      {loading && <Icon name="spinner" />}
      {children}
    </button>
  );
}

/** Same look as Button, for navigation. */
export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
}: CommonProps & { href: string }) {
  return (
    <Link href={href} className={buttonClasses({ variant, size, className })}>
      {children}
    </Link>
  );
}
