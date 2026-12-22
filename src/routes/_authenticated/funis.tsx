import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { instantiateTemplate, renderFunnelSvg, TEMPLATES } from "@/features/funnel/core/index.js";
import { FunnelAssistant } from "@/features/funnel/funnel-assistant";
import { FUNNEL_SCOPES, MAX_FUNNELS_PAGE, type FunnelScope } from "@/features/funnel/funnels";
import {
  createFunnelRecord,
  duplicateFunnel,
  emptyFunnelTrash,
  purgeFunnel,
  restoreFunnel,
  trashFunnel,
  updateFunnel,
} from "@/features/funnel/funnels.functions";
import { FUNNELS_KEY, funnelsListOptions } from "@/features/funnel/funnels.queries";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

const SCOPE_LABELS: Record<FunnelScope, TranslationKey> = {
  active: "funnel.scopeActive",
  draft: "funnel.scopeDraft",
  trash: "funnel.scopeTrash",
};

/** The tab strip: the assistant first, then the three lists. */
type FunnelView = "assistant" | FunnelScope;
const FUNNEL_VIEWS: FunnelView[] = ["assistant", ...FUNNEL_SCOPES];

/** New funnels are priced in kwanza, like the documents the core creates by default. */
const DEFAULT_CURRENCY = "AOA";

const EMPTY_LABELS: Record<FunnelScope, TranslationKey> = {
  active: "funnel.emptyActive",
  draft: "funnel.emptyDraft",
  trash: "funnel.emptyTrashList",
};

export const Route = createFileRoute("/_authenticated/funis")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(funnelsListOptions(MAX_FUNNELS_PAGE, "draft"));
  },
  head: () => ({
    meta: [
      { title: "SmartMind | Construtor de Funil" },
      {
        name: "description",
        content: "Desenhe o percurso do visitante e veja pessoas, vendas, custo e lucro.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FunnelsPage,
});

function FunnelsPage() {
  const { language, t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [view, setView] = useState<FunnelView>("assistant");
  // The lists keep showing drafts while the assistant tab is open, so switching back is instant.
  const scope: FunnelScope = view === "assistant" ? "draft" : view;
  const [pendingPurge, setPendingPurge] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const { data } = useSuspenseQuery(funnelsListOptions(MAX_FUNNELS_PAGE, scope));
  const refresh = () => queryClient.invalidateQueries({ queryKey: FUNNELS_KEY });

  const create = useMutation({
    mutationFn: (input: { title: string; content?: unknown }) =>
      createFunnelRecord({ data: input }),
    onSuccess: async ({ id }) => {
      await refresh();
      void router.navigate({ to: "/funil/$funnelId", params: { funnelId: id } });
    },
  });
  const act = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: () => void refresh(),
  });

  return (
    <AppShell>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl">
              {t("funnel.title")}
            </h1>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              {t("funnel.description")}
            </p>
          </div>
          <Button
            type="button"
            disabled={create.isPending}
            onClick={() => create.mutate({ title: t("funnel.untitled") })}
          >
            <Plus aria-hidden="true" />
            {t("funnel.new")}
          </Button>
        </div>

        <section className="mt-8" aria-label={t("funnel.templates")}>
          <h2 className="text-sm font-bold text-muted-foreground">{t("funnel.templates")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("funnel.templatesHint")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {TEMPLATES.map((template) => (
              <Button
                key={template.id}
                type="button"
                variant="outline"
                disabled={create.isPending}
                onClick={() =>
                  create.mutate({
                    title: template.name[language],
                    content: instantiateTemplate(template.id, { locale: language }),
                  })
                }
              >
                {template.name[language]}
              </Button>
            ))}
          </div>
        </section>

        <div className="mt-10 flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t("funnel.title")} className="flex gap-1">
            {FUNNEL_VIEWS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={view === item}
                onClick={() => setView(item)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  view === item
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                {t(item === "assistant" ? "funnel.assistant" : SCOPE_LABELS[item])}
              </button>
            ))}
          </div>
          {view === "trash" && data.funnels.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="ml-auto text-destructive"
              onClick={() => setConfirmEmpty(true)}
            >
              <Trash2 aria-hidden="true" />
              {t("funnel.emptyTrash")}
            </Button>
          )}
        </div>

        {view === "assistant" && (
          <section className="mt-6" aria-label={t("funnel.assistant")}>
            <FunnelAssistant currency={DEFAULT_CURRENCY} locale={language} />
          </section>
        )}

        <section
          className={cn("mt-6", view === "assistant" && "hidden")}
          aria-label={t(SCOPE_LABELS[scope])}
        >
          {data.funnels.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t(EMPTY_LABELS[scope])}</p>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.funnels.map((funnel) => (
                <li
                  key={funnel.id}
                  className="overflow-hidden rounded-2xl border border-border bg-card"
                >
                  {/* renderFunnelSvg builds the thumbnail from the catalogue, never from raw user HTML. */}
                  <div
                    aria-hidden="true"
                    className="flex h-36 items-center justify-center overflow-hidden bg-secondary [&_svg]:max-h-full [&_svg]:max-w-full"
                    dangerouslySetInnerHTML={{
                      __html: renderFunnelSvg(funnel.preview, { locale: language }),
                    }}
                  />
                  <div className="flex items-start gap-2 p-4">
                    <div className="min-w-0 flex-1">
                      {scope === "trash" ? (
                        <p className="truncate font-bold text-foreground">{funnel.title}</p>
                      ) : (
                        <Link
                          to="/funil/$funnelId"
                          params={{ funnelId: funnel.id }}
                          className="block truncate font-bold text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {funnel.title}
                        </Link>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {funnel.preview.nodes.length} {t("funnel.steps")} ·{" "}
                        {funnel.preview.edges.length} {t("funnel.links")}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("funnel.actions")}
                        >
                          <MoreHorizontal aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {scope === "trash" ? (
                          <>
                            <DropdownMenuItem
                              onSelect={() =>
                                act.mutate(() => restoreFunnel({ data: { id: funnel.id } }))
                              }
                            >
                              {t("funnel.restore")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onSelect={() => setPendingPurge(funnel.id)}
                            >
                              {t("funnel.purge")}
                            </DropdownMenuItem>
                          </>
                        ) : (
                          <>
                            <DropdownMenuItem
                              onSelect={() =>
                                act.mutate(() =>
                                  duplicateFunnel({
                                    data: {
                                      id: funnel.id,
                                      title: `${funnel.title} ${t("funnel.copySuffix")}`.slice(
                                        0,
                                        120,
                                      ),
                                    },
                                  }),
                                )
                              }
                            >
                              {t("funnel.duplicate")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() =>
                                act.mutate(() =>
                                  updateFunnel({
                                    data: {
                                      id: funnel.id,
                                      status: funnel.status === "published" ? "draft" : "published",
                                    },
                                  }),
                                )
                              }
                            >
                              {t(
                                funnel.status === "published"
                                  ? "funnel.unpublish"
                                  : "funnel.publish",
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onSelect={() =>
                                act.mutate(() => trashFunnel({ data: { id: funnel.id } }))
                              }
                            >
                              {t("funnel.moveToTrash")}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <AlertDialog open={pendingPurge !== null} onOpenChange={() => setPendingPurge(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("funnel.purge")}</AlertDialogTitle>
            <AlertDialogDescription>{t("funnel.purgeQuestion")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingPurge) act.mutate(() => purgeFunnel({ data: { id: pendingPurge } }));
                setPendingPurge(null);
              }}
            >
              {t("funnel.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmEmpty} onOpenChange={setConfirmEmpty}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("funnel.emptyTrash")}</AlertDialogTitle>
            <AlertDialogDescription>{t("funnel.emptyTrashQuestion")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                act.mutate(() => emptyFunnelTrash());
                setConfirmEmpty(false);
              }}
            >
              {t("funnel.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
