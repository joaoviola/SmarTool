import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string | undefined }) {
  return (
    <span
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-brand-small)]",
        className,
      )}
      style={{ background: "var(--gradient-brand)" }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="size-7" fill="none">
        <path
          d="M29 8.5H18a6.5 6.5 0 0 0 0 13h4a6.5 6.5 0 0 1 0 13H11"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="29" cy="8.5" r="2.6" fill="currentColor" />
        <circle cx="18" cy="21.5" r="2.6" fill="currentColor" />
        <circle cx="11" cy="34.5" r="2.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function BrandLogo({ className }: { className?: string | undefined }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      <BrandMark />
      <span className="truncate text-xl font-extrabold tracking-[-0.045em] text-foreground">
        Smart<span className="text-primary">Mind</span>
      </span>
    </span>
  );
}
