import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, FileText, Languages, LogOut, ShieldCheck, UserRound } from "lucide-react";

import { AppShell } from "@/components/app-sidebar";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { BrandCard } from "@/features/settings/brand-card";
import { PasswordCard } from "@/features/settings/password-card";
import { useSignOut } from "@/hooks/use-sign-out";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";

export const Route = createFileRoute("/_authenticated/definicoes")({
  head: () => ({
    meta: [
      { title: "SmartMind | Definições" },
      {
        name: "description",
        content: "Escolha o idioma da interface SmartMind: português ou inglês.",
      },
      { property: "og:title", content: "SmartMind | Definições" },
      {
        property: "og:description",
        content: "Escolha o idioma da interface SmartMind: português ou inglês.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { language, t } = useI18n();
  const { user } = Route.useRouteContext();
  const signOut = useSignOut();
  useLocalizedDocumentTitle("meta.settingsTitle");

  return (
    <AppShell>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-extrabold tracking-[0.18em] text-primary">
            {t("settings.eyebrow")}
          </p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl">
            {t("settings.title")}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            {t("settings.description")}
          </p>
        </div>

        <section
          className="mt-10 overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
          aria-labelledby="language-settings-title"
        >
          <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="min-w-0">
              <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
                <Languages className="size-6" aria-hidden="true" />
              </span>
              <h2
                id="language-settings-title"
                className="text-xl font-extrabold tracking-tight text-card-foreground"
              >
                {t("settings.languageTitle")}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                {t("settings.languageDescription")}
              </p>
            </div>
            <LanguageSwitcher className="justify-self-start p-1.5 lg:justify-self-end" />
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-secondary/60 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span className="text-sm font-semibold text-muted-foreground">
              {t("settings.current")}
            </span>
            <span className="inline-flex items-center gap-2 text-sm font-extrabold text-foreground">
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              {language === "pt" ? t("language.portugueseSelected") : t("language.englishSelected")}
            </span>
          </div>
        </section>

        <section
          className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-border bg-card p-6 sm:p-8"
          aria-labelledby="account-settings-title"
        >
          <div className="min-w-0">
            <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
              <UserRound className="size-6" aria-hidden="true" />
            </span>
            <h2
              id="account-settings-title"
              className="text-xl font-extrabold tracking-tight text-card-foreground"
            >
              {t("settings.accountTitle")}
            </h2>
            <p className="mt-2 truncate text-sm leading-6 text-muted-foreground">
              {t("settings.accountSignedInAs")}{" "}
              <span className="font-bold text-foreground">{user.email}</span>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            onClick={() => void signOut()}
          >
            <LogOut aria-hidden="true" />
            {t("nav.signOut")}
          </Button>
        </section>

        <BrandCard />

        <PasswordCard email={user.email ?? ""} />

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <article className="rounded-3xl border border-border bg-card p-6 sm:p-7">
            <ShieldCheck className="size-6 text-primary" aria-hidden="true" />
            <h2 className="mt-5 text-lg font-extrabold tracking-tight text-card-foreground">
              {t("settings.savedTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {t("settings.savedDescription")}
            </p>
          </article>
          <article className="rounded-3xl border border-border bg-card p-6 sm:p-7">
            <FileText className="size-6 text-primary" aria-hidden="true" />
            <h2 className="mt-5 text-lg font-extrabold tracking-tight text-card-foreground">
              {t("settings.contentTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {t("settings.contentDescription")}
            </p>
          </article>
        </div>
      </main>
    </AppShell>
  );
}
