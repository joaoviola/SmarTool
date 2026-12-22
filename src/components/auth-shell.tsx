import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/lib/i18n/language-context";

export function AuthShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-5 sm:px-6">
        <BrandLogo />
        <LanguageSwitcher />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-4">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-brand)] sm:p-9">
            {children}
          </div>
          <p className="mt-6 text-center text-xs font-bold tracking-[0.18em] text-muted-foreground">
            {t("brand.tagline").toUpperCase()}
          </p>
        </div>
      </main>
    </div>
  );
}
