import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { Filter, Network, Plus } from "lucide-react";

import { AppShell } from "@/components/app-sidebar";
import { MapThumbnail } from "@/components/mind-map/map-thumbnail";
import { Button } from "@/components/ui/button";
import { renderFunnelSvg } from "@/features/funnel/core/index.js";
import { funnelsListOptions } from "@/features/funnel/funnels.queries";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";
import { mindMapsListOptions } from "@/lib/mind-maps.queries";

const RECENT = 3;

export const Route = createFileRoute("/_authenticated/painel")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(
        mindMapsListOptions({ search: "", filter: "recent", limit: RECENT }),
      ),
      context.queryClient.ensureQueryData(funnelsListOptions(RECENT, "active")),
      context.queryClient.ensureQueryData(funnelsListOptions(RECENT, "draft")),
    ]);
  },
  head: () => ({
    meta: [
      { title: "SmartMind | Painel" },
      { name: "description", content: "O seu painel SmartMind: mapas mentais e funis." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-3xl font-extrabold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function Dashboard() {
  const { language, t } = useI18n();
  const { user } = useRouteContext({ from: "/_authenticated" });
  useLocalizedDocumentTitle("meta.dashboardTitle");

  const maps = useSuspenseQuery(
    mindMapsListOptions({ search: "", filter: "recent", limit: RECENT }),
  );
  const published = useSuspenseQuery(funnelsListOptions(RECENT, "active"));
  const drafts = useSuspenseQuery(funnelsListOptions(RECENT, "draft"));

  // The address is the only name we have; the part before @ reads better than the whole thing.
  const name = user.email.split("@")[0] ?? "";

  return (
    <AppShell>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-foreground sm:text-5xl">
          {t("home.greeting")}, {name}
        </h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">{t("home.subtitle")}</p>

        <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label={t("home.greeting")}>
          <Stat label={t("home.maps")} value={maps.data.maps.length} />
          <Stat label={t("home.funnels")} value={published.data.funnels.length} />
          <Stat label={t("home.drafts")} value={drafts.data.funnels.length} />
        </section>

        <section className="mt-8" aria-label={t("home.quickActions")}>
          <h2 className="text-sm font-bold text-muted-foreground">{t("home.quickActions")}</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/mapas">
                <Plus aria-hidden="true" />
                {t("home.newMap")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/funis">
                <Plus aria-hidden="true" />
                {t("home.newFunnel")}
              </Link>
            </Button>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="recent-maps">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-maps" className="flex items-center gap-2 text-lg font-extrabold">
              <Network className="size-4 text-primary" aria-hidden="true" />
              {t("home.recentMaps")}
            </h2>
            <Link to="/mapas" className="text-sm font-semibold text-primary hover:underline">
              {t("home.seeAll")}
            </Link>
          </div>
          {maps.data.maps.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t("home.nothingYet")}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {maps.data.maps.map((map) => (
                <li key={map.id}>
                  <Link
                    to="/mapa/$mapId"
                    params={{ mapId: map.id }}
                    className="block overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <MapThumbnail content={map.preview} />
                    <p className="truncate p-4 font-bold text-foreground">{map.title}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-10" aria-labelledby="recent-funnels">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-funnels" className="flex items-center gap-2 text-lg font-extrabold">
              <Filter className="size-4 text-primary" aria-hidden="true" />
              {t("home.recentFunnels")}
            </h2>
            <Link to="/funis" className="text-sm font-semibold text-primary hover:underline">
              {t("home.seeAll")}
            </Link>
          </div>
          {published.data.funnels.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t("home.nothingYet")}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {published.data.funnels.map((funnel) => (
                <li key={funnel.id}>
                  <Link
                    to="/funil/$funnelId"
                    params={{ funnelId: funnel.id }}
                    className="block overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-36 items-center justify-center overflow-hidden bg-secondary [&_svg]:max-h-full [&_svg]:max-w-full"
                      dangerouslySetInnerHTML={{
                        __html: renderFunnelSvg(funnel.preview, { locale: language }),
                      }}
                    />
                    <p className="truncate p-4 font-bold text-foreground">{funnel.title}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </AppShell>
  );
}
