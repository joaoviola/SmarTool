import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { PageStudioEditor } from "@/features/page-studio/page-editor";
import { studioPageOptions } from "@/features/page-studio/pages.queries";

/** The editor sits on its own screen: the page needs the whole window, like the funnel editor. */
export const Route = createFileRoute("/_authenticated/pagina/$pageId")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(studioPageOptions(params.pageId));
  },
  head: () => ({
    meta: [{ title: "SmartMind | Construtor de Páginas" }, { name: "robots", content: "noindex" }],
  }),
  component: EditorScreen,
});

function EditorScreen() {
  const { pageId } = Route.useParams();
  const { data } = useSuspenseQuery(studioPageOptions(pageId));
  return <PageStudioEditor page={data} />;
}
