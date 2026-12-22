import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";

import { MapEditor } from "@/components/mind-map/map-editor";
import { Button } from "@/components/ui/button";
import { useI18n, useLocalizedDocumentTitle } from "@/lib/i18n/language-context";
import { mindMapDetailOptions } from "@/lib/mind-maps.queries";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/mapa/$mapId")({
  loader: async ({ context, params }) => {
    if (!UUID_PATTERN.test(params.mapId)) throw notFound();
    await context.queryClient.fetchQuery(mindMapDetailOptions(params.mapId));
  },
  head: () => ({
    meta: [
      { title: "SmartMind | Editor" },
      { name: "description", content: "Edite o seu mapa mental na SmartMind." },
      { property: "og:title", content: "SmartMind | Editor" },
      { property: "og:description", content: "Edite o seu mapa mental na SmartMind." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: EditorPage,
  errorComponent: EditorError,
  notFoundComponent: EditorNotFound,
});

function EditorPage() {
  const { mapId } = Route.useParams();
  const { data: map } = useSuspenseQuery(mindMapDetailOptions(mapId));
  useLocalizedDocumentTitle("meta.editorTitle");

  return <MapEditor key={map.id} map={map} />;
}

function EditorNotFound() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          {t("editor.notFoundTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("editor.notFoundText")}</p>
        <Button asChild className="mt-6">
          <Link to="/mapas">{t("editor.back")}</Link>
        </Button>
      </div>
    </div>
  );
}

function EditorError({ error, reset }: ErrorComponentProps) {
  const { t } = useI18n();
  const router = useRouter();
  console.error(error);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-extrabold tracking-tight text-foreground">
          {t("error.title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("error.description")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            type="button"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            {t("error.tryAgain")}
          </Button>
          <Button asChild variant="outline">
            <Link to="/mapas">{t("editor.back")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
