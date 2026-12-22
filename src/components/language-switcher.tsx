import { useI18n } from "@/lib/i18n/language-context";
import { LANGUAGES } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border bg-secondary p-1",
        className,
      )}
    >
      {LANGUAGES.map((option) => {
        const isActive = language === option;
        const label =
          option === "pt" ? t("language.switchToPortuguese") : t("language.switchToEnglish");

        return (
          <button
            key={option}
            type="button"
            aria-label={label}
            aria-pressed={isActive}
            onClick={() => setLanguage(option)}
            className={cn(
              "min-w-11 rounded-full px-3 py-1.5 text-xs font-bold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {option.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
