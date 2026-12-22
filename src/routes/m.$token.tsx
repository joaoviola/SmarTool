import { useSuspenseQuery } from "@tanstack/react-query";
import { ClientOnly, createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { lazy, Suspense } from "react";

import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ExportMenu } from "@/components/mind-map/export-menu";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/language-context";
import { SHARE_TOKEN_PATTERN } from "@/lib/mind-maps";
import { sharedMindMapOptions } from "@/lib/mind-maps.queries";

// The canvas measures text with the browser, so it is drawn only there.
const MindMapCanvas = lazy(() => import("@/components/mind-map/mind-map-canvas"));

const FALLBACK_DESCRIPTION = "Mapa mental partilhado através da SmartMind.";

export const Route = createFileRoute("/m/$token")({
  loader: async ({ context, params }) => {
    if (!SHARE_TOKEN_PATTERN.test(params.token)) throw notFound();
    const map = await context.queryClient.ensureQueryData(sharedMindMapOptions(params.token));
    return { title: map.title };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} | SmartMind` : "SmartMind | Mapa partilhado";
    return {
      meta: [
        { title },
        { name: "description", content: FALLBACK_DESCRIPTION },
        { property: "og:title", content: title },
        { property: "og:description", content: FALLBACK_DESCRIPTION },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: SharedMapPage,
  errorComponent: SharedMapUnavailable,
  notFoundComponent: SharedMapUnavailable,
});

function SharedMapPage() {
  const { t } = useI18n();
  const { token } = Route.useParams();
  const { data: map } = useSuspenseQuery(sharedMindMapOptions(token));
  const loading = (
    <p
      role="status"
      className="flex size-full items-center justify-center text-sm font-semibold text-muted-foreground"
    >
      {t("shared.loading")}
    </p>
  );

  return (
    <div className="relative h-dvh overflow-hidden bg-card">
      <main className="absolute inset-0">
        <ClientOnly fallback={loading}>
          <Suspense fallback={loading}>
            <MindMapCanvas content={map.content} />
          </Suspense>
        </ClientOnly>
      </main>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3">
        <div className="pointer-events-auto flex min-w-0 max-w-full items-center gap-3 rounded-2xl border border-border bg-popover py-1.5 pl-2 pr-3 text-popover-foreground shadow-md">
          <Link
            to="/"
            aria-label="SmartMind"
            className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <BrandMark className="size-8 rounded-lg" />
          </Link>
          <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />
          <h1 className="min-w-0 max-w-[40vw] truncate text-sm font-extrabold tracking-tight sm:max-w-xs">
            {map.title}
          </h1>
          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground sm:inline-flex">
            <Eye className="size-3.5" aria-hidden="true" />
            {t("shared.readOnly")}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-md">
          <ExportMenu getContent={() => map.content} getTitle={() => map.title} />
          <Button asChild size="sm">
            <Link to="/auth">{t("shared.cta")}</Link>
          </Button>
          <LanguageSwitcher className="ml-1" />
        </div>
      </header>
    </div>
  );
}

function SharedMapUnavailable() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <BrandLogo />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          {t("shared.notFoundTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("shared.notFoundText")}</p>
        <Button asChild className="mt-6">
          <Link to="/">{t("shared.goHome")}</Link>
        </Button>
        <div className="mt-8 flex justify-center">
          <LanguageSwitcher />
        </div>
      </div>
    </div>
  );
}
