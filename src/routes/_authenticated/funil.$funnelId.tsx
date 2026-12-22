import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { FunnelEditor } from "@/features/funnel/funnel-editor";
import { funnelDetailOptions } from "@/features/funnel/funnels.queries";
import { useI18n } from "@/lib/i18n/language-context";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/funil/$funnelId")({
  loader: async ({ context, params }) => {
    if (!UUID_PATTERN.test(params.funnelId)) throw notFound();
    await context.queryClient.ensureQueryData(funnelDetailOptions(params.funnelId));
  },
  head: () => ({
    meta: [{ title: "SmartMind | Construtor de Funil" }, { name: "robots", content: "noindex" }],
  }),
  component: FunnelPage,
  errorComponent: FunnelError,
  notFoundComponent: FunnelError,
});

function FunnelPage() {
  const { funnelId } = Route.useParams();
  const { data: funnel } = useSuspenseQuery(funnelDetailOptions(funnelId));
  return <FunnelEditor key={funnel.id} funnel={funnel} />;
}

function FunnelError() {
  const { t } = useI18n();
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-xl font-extrabold tracking-tight text-foreground">
        {t("funnel.loadError")}
      </h1>
      <Button asChild className="mt-6">
        <Link to="/funis">{t("funnel.title")}</Link>
      </Button>
    </main>
  );
}
