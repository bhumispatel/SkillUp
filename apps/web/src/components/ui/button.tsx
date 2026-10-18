import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "success" | "danger" | "secondary" | "ghost";
type Size = "md" | "lg";

const base =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-extrabold uppercase tracking-wide " +
  "transition-[transform,box-shadow,background-color] duration-100 focus-visible:outline-none focus-visible:ring-4 " +
  "focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-50";

// Chunky, "pressable" buttons: a solid bottom edge that collapses when pressed.
const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white shadow-[0_4px_0_var(--brand-strong)] hover:brightness-110 active:translate-y-1 active:shadow-none",
  success:
    "bg-success text-white shadow-[0_4px_0_var(--success-strong)] hover:brightness-110 active:translate-y-1 active:shadow-none",
  danger:
    "bg-danger text-white shadow-[0_4px_0_var(--danger-strong)] hover:brightness-110 active:translate-y-1 active:shadow-none",
  secondary:
    "border-2 border-line bg-surface text-ink shadow-[0_4px_0_var(--line)] hover:bg-surface-muted active:translate-y-1 active:shadow-none",
  ghost: "text-ink-muted hover:bg-surface-muted",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-sm",
  lg: "h-14 px-8 text-base",
};

interface StyleProps {
  readonly variant?: Variant;
  readonly size?: Size;
}

export const buttonClasses = ({ variant = "primary", size = "md" }: StyleProps = {}, className?: string) =>
  cn(base, variants[variant], sizes[size], className);

export function Button({ variant, size, className, type = "button", ...props }: StyleProps & ComponentProps<"button">) {
  return <button type={type} className={buttonClasses({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: StyleProps & ComponentProps<typeof Link>) {
  return <Link className={buttonClasses({ variant, size }, className)} {...props} />;
}
