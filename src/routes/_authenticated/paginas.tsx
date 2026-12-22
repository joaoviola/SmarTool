import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Gauge, ImageUp, Loader2, Pencil, Trash2, Wand2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PagePreview } from "@/features/page-studio/page-preview";
import { MAX_PAGES_LIST, MODE_LABEL, type StudioPageSummary } from "@/features/page-studio/pages";
import { extractStudioPage, trashStudioPage } from "@/features/page-studio/pages.functions";
import {
  STUDIO_PAGES_KEY,
  studioPageOptions,
  studioPagesListOptions,
} from "@/features/page-studio/pages.queries";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

/**
 * Page Builder: paste a link, the studio brings the page in, and what arrives is said
 * plainly — an exact copy when the site allows it, a recreation otherwise, with a score that
 * compares the result against the original.
 */

const ERRORS: Record<string, TranslationKey> = {
  "studio-login-or-payment-page": "studio.errorSensitive",
  "studio-blocked-address": "studio.errorBlocked",
  "studio-invalid-url": "studio.errorUrl",
  "studio-host-not-found": "studio.errorHost",
  "studio-too-large": "studio.errorTooLarge",
  "studio-too-many-redirects": "studio.errorHost",
  "studio-page-did-not-open": "studio.errorDidNotOpen",
  "studio-import-timeout": "studio.errorTimeout",
  "studio-site-refused": "studio.errorRefused",
  "studio-save-failed": "studio.errorSave",
  // The screenshot path talks to Claude, so it fails in the ways the assistant does.
  "ai-no-key": "funnel.aiErrorNoKey",
  "ai-bad-key": "funnel.aiErrorBadKey",
  "ai-no-credit": "funnel.aiErrorNoCredit",
  "ai-rate-limit": "funnel.aiErrorRateLimit",
  "ai-offline": "funnel.aiErrorOffline",
  "ai-refused": "funnel.aiErrorRefused",
};

function errorKey(error: unknown): TranslationKey {
  const message = error instanceof Error ? error.message : "";
  for (const [code, key] of Object.entries(ERRORS)) {
    if (message.includes(code)) return key;
  }
  return "studio.errorFailed";
}

export const Route = createFileRoute("/_authenticated/paginas")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(studioPagesListOptions(MAX_PAGES_LIST));
  },
  head: () => ({
    meta: [
      { title: "SmartMind | Construtor de Páginas" },
      {
        name: "description",
        content: "Traga uma página para dentro da sua conta e mude tudo o que quiser.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PageStudio,
});

function PageStudio() {
  const { language, t } = useI18n();
  const queryClient = useQueryClient();
  const router = useRouter();

  const [url, setUrl] = useState("");
  const [failure, setFailure] = useState<TranslationKey | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [picture, setPicture] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const shotInput = useRef<HTMLInputElement | null>(null);

  const { data } = useSuspenseQuery(studioPagesListOptions(MAX_PAGES_LIST));

  const extract = useMutation({
    mutationFn: async () => {
      let base64 = "";
      let mediaType: "image/png" | "image/jpeg" | "image/webp" = "image/png";
      let name = "";
      if (picture) {
        const bytes = new Uint8Array(await picture.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] as number);
        base64 = btoa(binary);
        if (picture.type === "image/jpeg" || picture.type === "image/webp") {
          mediaType = picture.type;
        }
        name = picture.name.replace(/\.[^.]+$/, "").slice(0, 120);
      }
      return extractStudioPage({
        data: { url: picture ? "" : url.trim(), base64, mediaType, name, lang: language },
      });
    },
    onSuccess: ({ id }) => {
      setUrl("");
      setPicture(null);
      void queryClient.invalidateQueries({ queryKey: STUDIO_PAGES_KEY });
      toast.success(t("studio.imported"));
      // The skill's flow is link -> progress -> editor, so that is where this lands.
      void router.navigate({ to: "/pagina/$pageId", params: { pageId: id } });
    },
    onError: (error) => setFailure(errorKey(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => trashStudioPage({ data: { id } }),
    onSuccess: (_result, id) => {
      if (id === openId) setOpenId(null);
      void queryClient.invalidateQueries({ queryKey: STUDIO_PAGES_KEY });
    },
    onError: () => toast.error(t("studio.errorDelete")),
  });

  return (
    <AppShell>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl">
          {t("studio.title")}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
          {t("studio.description")}
        </p>

        <section
          className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-6"
          aria-label={t("studio.clone")}
        >
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              const file = event.dataTransfer.files?.[0];
              if (file?.type.startsWith("image/")) {
                setFailure(null);
                setPicture(file);
              }
            }}
            className={cn(
              "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition-colors",
              over ? "border-primary bg-primary-soft/40" : "border-border",
            )}
          >
            <ImageUp className="size-7 text-muted-foreground" aria-hidden="true" />
            {picture ? (
              <>
                {/* The picture itself, so the owner sees what is about to be extracted. */}
                <img
                  src={URL.createObjectURL(picture)}
                  alt=""
                  className="max-h-40 rounded-lg border border-border object-contain"
                  onLoad={(event) => URL.revokeObjectURL(event.currentTarget.src)}
                />
                <p className="text-sm font-bold">{picture.name}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("studio.removeImage")}
                  onClick={() => setPicture(null)}
                >
                  <X aria-hidden="true" />
                  {t("studio.dropClear")}
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">{t("studio.dropTitle")}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => shotInput.current?.click()}
                >
                  {t("studio.dropPick")}
                </Button>
              </>
            )}
            <input
              ref={shotInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                setFailure(null);
                setPicture(file);
              }}
            />
          </div>

          <div className="mt-5 grid gap-1.5">
            <Label htmlFor="studio-url">{t("studio.linkLabel")}</Label>
            <Input
              id="studio-url"
              type="url"
              inputMode="url"
              placeholder="https://..."
              value={url}
              disabled={picture !== null}
              onChange={(event) => {
                setUrl(event.target.value);
                setFailure(null);
              }}
            />
            <p className="text-xs text-muted-foreground">{t("studio.linkHint")}</p>
          </div>

          {failure && (
            <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
              {t(failure)}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={extract.isPending || (!picture && url.trim().length === 0)}
              onClick={() => {
                setFailure(null);
                extract.mutate();
              }}
            >
              {extract.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 aria-hidden="true" />
              )}
              {t("studio.clone")}
            </Button>
            {extract.isPending && (
              <span className="text-sm text-muted-foreground">{t("studio.shotWorking")}</span>
            )}
          </div>
        </section>

        <section className="mt-8" aria-label={t("studio.myPages")}>
          <h2 className="text-sm font-bold text-muted-foreground">{t("studio.myPages")}</h2>
          {data.pages.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t("studio.empty")}</p>
          ) : (
            <ul className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.pages.map((page) => (
                <PageCard
                  key={page.id}
                  page={page}
                  open={openId === page.id}
                  onToggle={() => setOpenId(openId === page.id ? null : page.id)}
                  onDelete={() => setPendingDelete(page.id)}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      <AlertDialog open={pendingDelete !== null} onOpenChange={() => setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("studio.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("studio.deleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) remove.mutate(pendingDelete);
                setPendingDelete(null);
              }}
            >
              {t("studio.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function PageCard({
  page,
  open,
  onToggle,
  onDelete,
}: {
  page: StudioPageSummary;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();

  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-start gap-2 p-4">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{page.name}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-bold",
                page.mode === "recreated" ? "bg-secondary" : "bg-success/15 text-success",
              )}
            >
              {t(MODE_LABEL[page.mode] as TranslationKey)}
            </span>
            {page.fidelity !== null && (
              <span className="inline-flex items-center gap-1 font-semibold">
                <Gauge className="size-3.5" aria-hidden="true" />
                {page.fidelity.toFixed(1)}/10
              </span>
            )}
          </p>
          {page.url && <p className="mt-1 truncate text-xs text-muted-foreground">{page.url}</p>}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("studio.delete")}
          title={t("studio.delete")}
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {open && <OpenPreview id={page.id} name={page.name} />}

      <div className="flex gap-2 border-t border-border p-3">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={onToggle}>
          {t(open ? "studio.hide" : "studio.view")}
        </Button>
        <Button asChild size="sm" className="flex-1">
          <Link to="/pagina/$pageId" params={{ pageId: page.id }}>
            <Pencil aria-hidden="true" />
            {t("studio.openEditor")}
          </Link>
        </Button>
      </div>
    </li>
  );
}

/** The page itself, loaded only when asked for: a stored page can be megabytes. */
function OpenPreview({ id, name }: { id: string; name: string }) {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(studioPageOptions(id));

  return (
    <div className="border-t border-border">
      <PagePreview
        html={data.html}
        assets={data.assets}
        title={name}
        className="h-80 w-full bg-white"
      />
      {data.report.notes.length > 0 && (
        <p className="px-4 py-2 text-xs text-muted-foreground">
          {t("studio.notes")}: {data.report.notes.join(", ")}
        </p>
      )}
    </div>
  );
}
