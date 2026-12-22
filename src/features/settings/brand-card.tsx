import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Palette, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

import {
  ACCENT_PRESETS,
  EMPTY_SETTINGS,
  MAX_BRAND_NAME,
  readableOn,
  workspaceSettingsSchema,
  type WorkspaceSettings,
} from "./workspace";
import { saveWorkspaceSettings } from "./workspace.functions";
import { WORKSPACE_SETTINGS_KEY, useWorkspaceSettings } from "./workspace.queries";

/**
 * White label: the name, the logo and the colour the account wears. Saving repaints the app at
 * once, because the sidebar reads the same query this writes to.
 */

export function BrandCard() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const saved = useWorkspaceSettings();

  const [draft, setDraft] = useState<WorkspaceSettings>(saved);
  const [problem, setProblem] = useState<TranslationKey | null>(null);

  // The query answers after the first paint; adopt it unless the owner is already typing.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) setDraft(saved);
  }, [saved, touched]);

  const edit = (patch: Partial<WorkspaceSettings>) => {
    setTouched(true);
    setProblem(null);
    setDraft((current) => ({ ...current, ...patch }));
  };

  const save = useMutation({
    mutationFn: (settings: WorkspaceSettings) => saveWorkspaceSettings({ data: settings }),
    onSuccess: (settings) => {
      queryClient.setQueryData(WORKSPACE_SETTINGS_KEY, settings);
      setTouched(false);
      toast.success(t("settings.brandSaved"));
    },
    onError: () => toast.error(t("settings.brandFailed")),
  });

  const submit = () => {
    const parsed = workspaceSettingsSchema.safeParse(draft);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "";
      setProblem(
        message === "logo-url-must-be-https"
          ? "settings.brandLogoInvalid"
          : "settings.brandAccentInvalid",
      );
      return;
    }
    save.mutate(parsed.data);
  };

  return (
    <section
      className="mt-5 rounded-3xl border border-border bg-card p-6 sm:p-8"
      aria-labelledby="brand-settings-title"
    >
      <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
        <Palette className="size-6" aria-hidden="true" />
      </span>
      <h2
        id="brand-settings-title"
        className="text-xl font-extrabold tracking-tight text-card-foreground"
      >
        {t("settings.brandTitle")}
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
        {t("settings.brandDescription")}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="brand-name">{t("settings.brandName")}</Label>
            <Input
              id="brand-name"
              value={draft.brandName}
              maxLength={MAX_BRAND_NAME}
              placeholder="SmartMind"
              onChange={(event) => edit({ brandName: event.target.value })}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="brand-logo">{t("settings.brandLogo")}</Label>
            <Input
              id="brand-logo"
              type="url"
              inputMode="url"
              value={draft.logoUrl}
              placeholder="https://..."
              onChange={(event) => edit({ logoUrl: event.target.value })}
            />
            <p className="text-xs text-muted-foreground">{t("settings.brandLogoHint")}</p>
          </div>

          <div className="grid gap-1.5">
            <Label>{t("settings.brandAccent")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map((colour) => (
                <button
                  key={colour}
                  type="button"
                  aria-label={colour}
                  aria-pressed={draft.accent.toLowerCase() === colour.toLowerCase()}
                  onClick={() => edit({ accent: colour })}
                  className={cn(
                    "inline-flex size-8 items-center justify-center rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    draft.accent.toLowerCase() === colour.toLowerCase()
                      ? "scale-110 border-foreground"
                      : "border-transparent",
                  )}
                  style={{ background: colour, color: readableOn(colour) }}
                >
                  {draft.accent.toLowerCase() === colour.toLowerCase() && (
                    <Check className="size-4" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
            <Input
              aria-label={t("settings.brandAccent")}
              value={draft.accent}
              placeholder="#B4121B"
              maxLength={7}
              onChange={(event) => edit({ accent: event.target.value })}
              className="mt-1 max-w-36 font-mono"
            />
          </div>

          {problem && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {t(problem)}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={save.isPending} onClick={submit}>
              {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              {t("settings.brandSave")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => {
                setTouched(true);
                setProblem(null);
                setDraft(EMPTY_SETTINGS);
                save.mutate(EMPTY_SETTINGS);
              }}
            >
              <RotateCcw aria-hidden="true" />
              {t("settings.brandReset")}
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-secondary/50 p-5">
          <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("settings.brandPreview")}
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            {draft.logoUrl ? (
              <img
                src={draft.logoUrl}
                alt=""
                className="size-10 shrink-0 rounded-xl object-contain"
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
            ) : (
              <span
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold"
                style={{
                  background: draft.accent || "var(--primary)",
                  color: draft.accent ? readableOn(draft.accent) : "var(--primary-foreground)",
                }}
                aria-hidden="true"
              >
                {(draft.brandName || "SmartMind").slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="truncate text-xl font-extrabold tracking-[-0.045em]">
              {draft.brandName || "SmartMind"}
            </span>
          </div>
          <span
            className="mt-5 inline-flex items-center rounded-lg px-4 py-2 text-sm font-bold"
            style={{
              background: draft.accent || "var(--primary)",
              color: draft.accent ? readableOn(draft.accent) : "var(--primary-foreground)",
            }}
          >
            {t("settings.brandPreviewButton")}
          </span>
        </div>
      </div>
    </section>
  );
}
