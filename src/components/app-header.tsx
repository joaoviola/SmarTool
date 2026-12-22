import { Link, useLocation } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, Settings2 } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/use-sign-out";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

export function AppHeader() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const signOut = useSignOut();

  const links = [
    {
      to: "/painel",
      label: t("nav.dashboard"),
      icon: LayoutDashboard,
      active: pathname === "/painel",
    },
    {
      to: "/definicoes",
      label: t("nav.settings"),
      icon: Settings2,
      active: pathname === "/definicoes",
    },
  ] as const;

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-3 sm:flex sm:h-20 sm:gap-8 sm:px-6 sm:py-0 lg:px-8">
        <Link
          to="/painel"
          aria-label="SmartMind"
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <BrandLogo />
        </Link>

        <nav
          aria-label={t("nav.label")}
          className="col-span-2 col-start-1 row-start-2 flex items-center gap-1 sm:order-none sm:col-span-1 sm:col-start-auto sm:row-start-auto sm:ml-4"
        >
          {links.map(({ to, label, icon: Icon, active }) => (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex min-w-0 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </nav>

        <div className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end sm:col-start-auto sm:row-start-auto sm:ml-auto">
          <LanguageSwitcher />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("nav.signOut")}
            title={t("nav.signOut")}
            onClick={() => void signOut()}
          >
            <LogOut aria-hidden="true" />
          </Button>
        </div>
      </div>
    </header>
  );
}
