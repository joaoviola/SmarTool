import { useMutation } from "@tanstack/react-query";
import { Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

import { type PageTracking } from "./pages";
import { saveStudioTracking } from "./pages.functions";

/**
 * "Pixels e rastreio". Every channel is a list, so an account can add as many as it needs, and
 * what is typed is checked by the core's own validator on the server before it is stored.
 *
 * Conversions API tokens are deliberately absent: they belong in the host's environment
 * variables, named after each pixel, and the ZIP's .env.example already lists them. A token
 * pasted here would travel into the published page, so the server refuses one outright.
 */

type Channel = "meta" | "tiktok" | "gtm" | "ga4" | "clarity";

/** The events a conversion can be tied to. Purchase is deliberately absent: a click is not a sale. */
const EVENTS = [
  "Lead",
  "Contact",
  "InitiateCheckout",
  "AddToCart",
  "CompleteRegistration",
  "ViewContent",
  "Schedule",
  "Subscribe",
] as const;

const CHANNELS: { key: Channel; label: TranslationKey; hint: string; server?: boolean }[] = [
  { key: "meta", label: "studio.pixelMeta", hint: "123456789012345", server: true },
  { key: "tiktok", label: "studio.pixelTiktok", hint: "CXXXXXXXXXXXXXXXXXXX", server: true },
  { key: "gtm", label: "studio.pixelGtm", hint: "GTM-ABCD123" },
  { key: "ga4", label: "studio.pixelGa4", hint: "G-ABCDEF1234" },
  { key: "clarity", label: "studio.pixelClarity", hint: "abcdefghij" },
];

export function TrackingPanel({
  pageId,
  tracking,
  onSaved,
}: {
  pageId: string;
  tracking: PageTracking;
  onSaved: (next: PageTracking) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PageTracking>(tracking);

  const save = useMutation({
    mutationFn: (next: PageTracking) =>
      saveStudioTracking({ data: { id: pageId, tracking: next } }),
    onSuccess: (_result, next) => {
      onSaved(next);
      setOpen(false);
      toast.success(t("studio.pixelsSaved"));
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "";
      toast.error(
        t(
          message.includes("token-in-page")
            ? "studio.pixelTokenRefused"
            : message.includes("bad-pixel")
              ? "studio.pixelBadId"
              : "studio.saveFailed",
        ),
      );
    },
  });

  const edit = (
    key: Channel,
    index: number,
    patch: Partial<{ id: string; name: string; server: boolean }>,
  ) =>
    setDraft((current) => ({
      ...current,
      [key]: current[key].map((entry, at) => (at === index ? { ...entry, ...patch } : entry)),
    }));

  const add = (key: Channel) =>
    setDraft((current) => ({
      ...current,
      [key]: [...current[key], { id: "", name: "", server: false }],
    }));

  const drop = (key: Channel, index: number) =>
    setDraft((current) => ({
      ...current,
      [key]: current[key].filter((_entry, at) => at !== index),
    }));

  // Counting both tells the owner the events will be recorded twice.
  const doubleCount = draft.gtm.length > 0 && draft.meta.length + draft.ga4.length > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(tracking);
      }}
    >
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t("studio.pixels")}
      </Button>
      <DialogContent
        className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto sm:max-w-lg"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("studio.pixels")}</DialogTitle>
          <DialogDescription>{t("studio.pixelsHint")}</DialogDescription>
        </DialogHeader>

        {CHANNELS.map((channel) => (
          <div key={channel.key} className="grid gap-2">
            <Label>{t(channel.label)}</Label>
            {draft[channel.key].map((entry, index) => (
              <div key={index} className="grid gap-1.5 rounded-lg border border-border p-2">
                <div className="flex items-center gap-2">
                  <Input
                    value={entry.id}
                    placeholder={channel.hint}
                    aria-label={t(channel.label)}
                    onChange={(event) => edit(channel.key, index, { id: event.target.value })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("studio.removeElement")}
                    onClick={() => drop(channel.key, index)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                {/* With several accounts on one channel, a name is the only way to tell them apart. */}
                <Input
                  className="h-8 text-xs"
                  value={entry.name}
                  aria-label={t("studio.pixelName")}
                  placeholder={t("studio.pixelName")}
                  onChange={(event) => edit(channel.key, index, { name: event.target.value })}
                />
                {channel.server && (
                  <>
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Switch
                        checked={entry.server}
                        onCheckedChange={(on) => edit(channel.key, index, { server: on })}
                      />
                      {t("studio.pixelServer")}
                    </label>
                    {entry.server && (
                      <div className="grid gap-1 rounded-lg bg-secondary/60 p-2">
                        <p className="text-xs font-bold">{t("studio.capiTitle")}</p>
                        <p className="text-xs text-muted-foreground">{t("studio.capiHint")}</p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 truncate rounded bg-background px-2 py-1 font-mono text-[11px]">
                            {(channel.key === "meta"
                              ? "META_CAPI_TOKEN_"
                              : "TIKTOK_ACCESS_TOKEN_") +
                              (entry.id.trim() || t("studio.capiIdHere"))}
                          </code>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!entry.id.trim()}
                            onClick={() => {
                              const name =
                                (channel.key === "meta"
                                  ? "META_CAPI_TOKEN_"
                                  : "TIKTOK_ACCESS_TOKEN_") + entry.id.trim();
                              void navigator.clipboard
                                .writeText(name)
                                .then(() => toast.success(t("studio.capiCopied")));
                            }}
                          >
                            <Copy aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-self-start"
              onClick={() => add(channel.key)}
            >
              <Plus aria-hidden="true" />
              {t("studio.pixelAdd")}
            </Button>
          </div>
        ))}

        <div className="grid gap-2">
          <Label>{t("studio.pixelGoogleAds")}</Label>
          {draft.googleAds.map((entry, index) => (
            <div key={index} className="grid gap-1.5 rounded-lg border border-border p-2">
              <div className="flex items-center gap-2">
                <Input
                  value={entry.id}
                  placeholder="AW-123456789"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      googleAds: current.googleAds.map((row, at) =>
                        at === index ? { ...row, id: event.target.value } : row,
                      ),
                    }))
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("studio.removeElement")}
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      googleAds: current.googleAds.filter((_row, at) => at !== index),
                    }))
                  }
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={entry.label}
                  placeholder={t("studio.pixelAdsLabel")}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      googleAds: current.googleAds.map((row, at) =>
                        at === index ? { ...row, label: event.target.value } : row,
                      ),
                    }))
                  }
                />
                <select
                  value={entry.event}
                  aria-label={t("studio.pixelAdsEvent")}
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      googleAds: current.googleAds.map((row, at) =>
                        at === index ? { ...row, event: event.target.value } : row,
                      ),
                    }))
                  }
                >
                  {EVENTS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="justify-self-start"
            onClick={() =>
              setDraft((current) => ({
                ...current,
                googleAds: [...current.googleAds, { id: "", label: "", event: "Lead" }],
              }))
            }
          >
            <Plus aria-hidden="true" />
            {t("studio.pixelAdd")}
          </Button>
        </div>

        {doubleCount && (
          <p className="rounded-lg border border-border bg-secondary/60 p-3 text-xs">
            {t("studio.pixelDoubleCount")}
          </p>
        )}

        <div className="grid gap-2 border-t border-border pt-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={draft.consent === "required"}
              onCheckedChange={(on) =>
                setDraft((current) => ({
                  ...current,
                  consent: on ? "required" : "not-required",
                }))
              }
            />
            {t("studio.pixelConsent")}
          </label>
          <p className="text-xs text-muted-foreground">{t("studio.pixelConsentHint")}</p>
          <Input
            value={draft.privacyUrl}
            placeholder={t("studio.pixelPrivacy")}
            onChange={(event) =>
              setDraft((current) => ({ ...current, privacyUrl: event.target.value }))
            }
          />
        </div>

        <p className="text-xs text-muted-foreground">{t("studio.pixelTokens")}</p>

        <Button type="button" disabled={save.isPending} onClick={() => save.mutate(draft)}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {t("studio.save")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
