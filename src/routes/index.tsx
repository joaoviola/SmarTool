import { createFileRoute, redirect } from "@tanstack/react-router";

// The app has no public landing page: the home is the signed-in dashboard, whose gate sends
// signed-out visitors to /auth.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmartMind | Os Meus Mapas" },
      { name: "description", content: "Crie, guarde e organize os seus mapas mentais." },
      { property: "og:title", content: "SmartMind | Os Meus Mapas" },
      { property: "og:description", content: "Crie, guarde e organize os seus mapas mentais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
