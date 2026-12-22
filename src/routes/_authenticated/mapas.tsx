import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Link2, MoreHorizontal, Network, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
import { MapThumbnail } from "@/components/mind-map/map-thumbnail";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";
import { isMindMapFilter, MIND_MAP_FILTERS, type MindMapFilter } from "@/lib/mind-map-filters";
import { MAX_TITLE_LENGTH, type MindMapSummary } from "@/lib/mind-maps";
import { createMindMap, deleteMindMap, updateMindMap } from "@/lib/mind-maps.functions";
import {
  MIND_MAPS_KEY,
  MIND_MAPS_PAGE_SIZE,
  mindMapDetailOptions,
  mindMapsListOptions,
} from "@/lib/mind-maps.queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/mapas")({
  validateSearch: (search: Record<string, unknown>): { q?: string; tab?: MindMapFilter } => {
    const q = search["q"];
    const tab = search["tab"];
    const text = typeof q === "string" ? q.trim().slice(0, MAX_TITLE_LENGTH) : "";
    return {
      ...(text ? { q: text } : {}),
      ...(isMindMapFilter(tab) && tab !== "recent" ? { tab } : {}),
    };
  },
  loaderDeps: ({ search }) => ({ q: search.q ?? "", tab: search.tab ?? "recent" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(
      mindMapsListOptions({ search: deps.q, filter: deps.tab, limit: MIND_MAPS_PAGE_SIZE }),
    );
  },
  head: () => ({
    meta: [
      { title: "SmartMind | Os Meus Mapas" },
      { name: "description", content: "Crie, guarde e organize os seus mapas mentais." },
      { property: "og:title", content: "SmartMind | Os Meus Mapas" },
      { property: "og:description", content: "Crie, guarde e organize os seus mapas mentais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
  errorComponent: DashboardError,
  notFoundComponent: DashboardNotFound,
});

function Dashboard() {
  const { t, language } = useI18n();
  useLocalizedDocumentTitle("meta.dashboardTitle");
  const search = Route.useSearch();
  const navigateSearch = Route.useNavigate();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const query = search.q ?? "";
  const filter: MindMapFilter = search.tab ?? "recent";
  const hasFilters = Boolean(query) || filter !== "recent";

  const [searchText, setSearchText] = useState(query);
  const [limit, setLimit] = useState(MIND_MAPS_PAGE_SIZE);
  const [renaming, setRenaming] = useState<MindMapSummary | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deleting, setDeleting] = useState<MindMapSummary | null>(null);

  const applyFilters = (nextQuery: string, nextFilter: MindMapFilter) => {
    setLimit(MIND_MAPS_PAGE_SIZE);
    void navigateSearch({
      to: ".",
      search: () => ({
        ...(nextQuery ? { q: nextQuery } : {}),
        ...(nextFilter !== "recent" ? { tab: nextFilter } : {}),
      }),
      replace: true,
    });
  };

  // Typing filters the list shortly after the last keystroke.
  useEffect(() => {
    const next = searchText.trim();
    if (next === query) return;
    const timer = window.setTimeout(() => applyFilters(next, filter), 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const list = useQuery({
    ...mindMapsListOptions({ search: query, filter, limit }),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: MIND_MAPS_KEY });
  const failed = (error: unknown) => {
    console.error(error);
    toast.error(t("maps.actionError"));
  };

  const create = useServerFn(createMindMap);
  const update = useServerFn(updateMindMap);
  const remove = useServerFn(deleteMindMap);

  const createMutation = useMutation({
    mutationFn: (title: string) => create({ data: { title } }),
    onSuccess: async ({ id }) => {
      void refresh();
      await navigate({ to: "/mapa/$mapId", params: { mapId: id } });
    },
    onError: failed,
  });

  const favoriteMutation = useMutation({
    mutationFn: (map: MindMapSummary) =>
      update({ data: { id: map.id, isFavorite: !map.isFavorite } }),
    onSuccess: () => refresh(),
    onError: failed,
  });

  const renameMutation = useMutation({
    mutationFn: (input: { id: string; title: string }) => update({ data: input }),
    onSuccess: async () => {
      setRenaming(null);
      toast.success(t("maps.renamed"));
      await refresh();
    },
    onError: failed,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: async ({ id }) => {
      setDeleting(null);
      queryClient.removeQueries({ queryKey: mindMapDetailOptions(id).queryKey });
      toast.success(t("maps.deleted"));
      await refresh();
    },
    onError: failed,
  });

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = renameText.trim();
    if (!renaming || !title || renameMutation.isPending) return;
    renameMutation.mutate({ id: renaming.id, title });
  };

  const dateFormat = new Intl.DateTimeFormat(language === "pt" ? "pt-PT" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const maps = list.data?.maps ?? [];

  return (
    <AppShell>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="min-w-0">
            <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl">
              {t("maps.title")}
            </h1>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              {t("maps.description")}
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            className="justify-self-start sm:justify-self-end"
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate(t("maps.untitled"))}
          >
            <Plus aria-hidden="true" />
            {createMutation.isPending ? t("maps.creating") : t("maps.new")}
          </Button>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="relative min-w-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={t("maps.searchLabel")}
              placeholder={t("maps.searchPlaceholder")}
              value={searchText}
              maxLength={MAX_TITLE_LENGTH}
              onChange={(event) => setSearchText(event.target.value)}
              className="h-11 rounded-full bg-card pl-10"
            />
          </div>
          <div
            role="group"
            aria-label={t("maps.filterLabel")}
            className="inline-flex items-center gap-0.5 justify-self-start rounded-full border border-border bg-secondary p-1"
          >
            {MIND_MAP_FILTERS.map((value) => ({
              value,
              label: t(
                value === "recent"
                  ? "maps.filterRecent"
                  : value === "favorites"
                    ? "maps.filterFavorites"
                    : "maps.filterShared",
              ),
            })).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => applyFilters(searchText.trim(), option.value)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  filter === option.value
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <section className="mt-8" aria-label={t("maps.title")}>
          {list.isPending ? (
            <p
              role="status"
              className="py-16 text-center text-sm font-semibold text-muted-foreground"
            >
              {t("maps.loading")}
            </p>
          ) : list.isError ? (
            <div className="rounded-3xl border border-border bg-card px-6 py-14 text-center">
              <p className="text-sm font-semibold text-foreground">{t("maps.loadError")}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => void list.refetch()}
              >
                {t("maps.retry")}
              </Button>
            </div>
          ) : maps.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center">
              <span className="mx-auto mb-5 inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
                <Network className="size-7" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-extrabold tracking-tight text-card-foreground">
                {t(hasFilters ? "maps.noResultsTitle" : "maps.emptyTitle")}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                {t(hasFilters ? "maps.noResultsText" : "maps.emptyText")}
              </p>
              {hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-6"
                  onClick={() => {
                    setSearchText("");
                    applyFilters("", "recent");
                  }}
                >
                  {t("maps.clearFilters")}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="mt-6"
                  disabled={createMutation.isPending}
                  onClick={() => createMutation.mutate(t("maps.untitled"))}
                >
                  <Plus aria-hidden="true" />
                  {t("maps.new")}
                </Button>
              )}
            </div>
          ) : (
            <>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {maps.map((map) => (
                  <li
                    key={map.id}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-shadow hover:shadow-md"
                  >
                    <Link
                      to="/mapa/$mapId"
                      params={{ mapId: map.id }}
                      aria-label={map.title}
                      className="block aspect-[16/9] bg-secondary p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <MapThumbnail content={map.preview} />
                    </Link>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-border py-3 pl-4 pr-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold tracking-tight text-card-foreground">
                          {map.title}
                        </p>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                          {map.isShared && (
                            <Link2
                              className="size-3.5 shrink-0 text-primary"
                              aria-label={t("maps.sharedBadge")}
                            />
                          )}
                          <span className="truncate">
                            {t("maps.updated")} {dateFormat.format(new Date(map.updatedAt))}
                          </span>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t(
                            map.isFavorite ? "maps.favoriteRemove" : "maps.favoriteAdd",
                          )}
                          aria-pressed={map.isFavorite}
                          title={t(map.isFavorite ? "maps.favoriteRemove" : "maps.favoriteAdd")}
                          disabled={favoriteMutation.isPending}
                          onClick={() => favoriteMutation.mutate(map)}
                        >
                          <Star
                            className={cn(map.isFavorite && "fill-warning text-warning")}
                            aria-hidden="true"
                          />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t("maps.actions")}
                              title={t("maps.actions")}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => {
                                setRenameText(map.title);
                                setRenaming(map);
                              }}
                            >
                              <Pencil aria-hidden="true" />
                              {t("maps.rename")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onSelect={() => setDeleting(map)}
                            >
                              <Trash2 aria-hidden="true" />
                              {t("maps.delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              {list.data?.hasMore && (
                <div className="mt-8 text-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={list.isFetching}
                    onClick={() => setLimit((current) => current + MIND_MAPS_PAGE_SIZE)}
                  >
                    {t("maps.loadMore")}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Dialog open={renaming !== null} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent>
          <form onSubmit={submitRename} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{t("maps.renameTitle")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="rename-map-title">{t("maps.renameLabel")}</Label>
              <Input
                id="rename-map-title"
                value={renameText}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(event) => setRenameText(event.target.value)}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>
                {t("maps.cancel")}
              </Button>
              <Button type="submit" disabled={!renameText.trim() || renameMutation.isPending}>
                {t("maps.renameSave")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("maps.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="mb-1 block font-bold text-foreground">{deleting?.title}</span>
              {t("maps.deleteText")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("maps.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) deleteMutation.mutate(deleting.id);
              }}
            >
              {t("maps.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function DashboardNotFound() {
  return <DashboardError />;
}

function DashboardError({ error, reset }: Partial<ErrorComponentProps>) {
  const { t } = useI18n();
  const router = useRouter();
  if (error) console.error(error);

  return (
    <AppShell>
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-extrabold tracking-tight text-foreground">
          {t("maps.loadError")}
        </h1>
        <Button
          type="button"
          className="mt-6"
          onClick={() => {
            void router.invalidate();
            reset?.();
          }}
        >
          {t("maps.retry")}
        </Button>
      </main>
    </AppShell>
  );
}
