import { Plus, Tag, Trash2 } from "lucide-react";
import { useState } from "react";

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

import type { PageTracking } from "@/features/page-studio/pages";

/**
 * Pixels on the VSL page. The same shape the Page Builder stores, so a pixel set moves between
 * the two without translation. Saved with the player, not separately — the save button in the
 * builder writes both at once.
 */

type Channel = "meta" | "tiktok" | "gtm" | "ga4" | "clarity";

const CHANNELS: { key: Channel; label: TranslationKey; hint: string; server?: boolean }[] = [
  { key: "meta", label: "studio.pixelMeta", hint: "123456789012345", server: true },
  { key: "tiktok", label: "studio.pixelTiktok", hint: "CXXXXXXXXXXXXXXXXXXX", server: true },
  { key: "gtm", label: "studio.pixelGtm", hint: "GTM-ABCD123" },
  { key: "ga4", label: "studio.pixelGa4", hint: "G-ABCDEF1234" },
  { key: "clarity", label: "studio.pixelClarity", hint: "abcdefghij" },
];

export function VslTracking({
  tracking,
  onChange,
}: {
  tracking: PageTracking;
  onChange: (next: PageTracking) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const count = CHANNELS.reduce((total, channel) => total + tracking[channel.key].length, 0);

  const edit = (
    key: Channel,
    index: number,
    patch: Partial<{ id: string; name: string; server: boolean }>,
  ) =>
    onChange({
      ...tracking,
      [key]: tracking[key].map((entry, at) => (at === index ? { ...entry, ...patch } : entry)),
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Tag aria-hidden="true" />
        {t("studio.pixels")}
        {count > 0 && ` (${count})`}
      </Button>
      <DialogContent
        className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto sm:max-w-lg"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("studio.pixels")}</DialogTitle>
          <DialogDescription>{t("vsl.pixelsHint")}</DialogDescription>
        </DialogHeader>

        {CHANNELS.map((channel) => (
          <div key={channel.key} className="grid gap-2">
            <Label>{t(channel.label)}</Label>
            {tracking[channel.key].map((entry, index) => (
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
                    onClick={() =>
                      onChange({
                        ...tracking,
                        [channel.key]: tracking[channel.key].filter((_e, at) => at !== index),
                      })
                    }
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                <Input
                  className="h-8 text-xs"
                  value={entry.name}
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
                        <code className="truncate rounded bg-background px-2 py-1 font-mono text-[11px]">
                          {(channel.key === "meta" ? "META_CAPI_TOKEN_" : "TIKTOK_ACCESS_TOKEN_") +
                            (entry.id.trim() || t("studio.capiIdHere"))}
                        </code>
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
              onClick={() =>
                onChange({
                  ...tracking,
                  [channel.key]: [...tracking[channel.key], { id: "", name: "", server: false }],
                })
              }
            >
              <Plus aria-hidden="true" />
              {t("studio.pixelAdd")}
            </Button>
          </div>
        ))}

        <div className="grid gap-1.5 border-t border-border pt-4">
          <Label htmlFor="vsl-click-event">{t("studio.clickEvent")}</Label>
          <select
            id="vsl-click-event"
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={tracking.clickEvent}
            onChange={(event) =>
              onChange({
                ...tracking,
                clickEvent: event.target.value as PageTracking["clickEvent"],
              })
            }
          >
            <option value="none">{t("studio.clickEventNone")}</option>
            <option value="Purchase">Purchase — compra</option>
            <option value="ViewContent">ViewContent — viu o conteúdo</option>
            <option value="PageView">PageView — visita</option>
            <option value="InitiateCheckout">InitiateCheckout — início de checkout</option>
            <option value="AddToCart">AddToCart — adicionar ao carrinho</option>
            <option value="Lead">Lead — contacto interessado</option>
            <option value="CompleteRegistration">CompleteRegistration — registo</option>
            <option value="Schedule">Schedule — marcação</option>
            <option value="Subscribe">Subscribe — subscrição</option>
            <option value="Contact">Contact — contacto</option>
          </select>
          <p className="text-xs text-muted-foreground">{t("studio.clickEventHint")}</p>
        </div>

        <label className="flex items-center gap-2 pt-2 text-sm">
          <Switch
            checked={tracking.consent === "required"}
            onCheckedChange={(on) =>
              onChange({ ...tracking, consent: on ? "required" : "not-required" })
            }
          />
          {t("studio.pixelConsent")}
        </label>

        <Button type="button" onClick={() => setOpen(false)}>
          {t("vsl.pixelsDone")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
