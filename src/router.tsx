import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { AppLoading } from "./components/app-loading";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // The signed-in area renders on the client only, so without these every entry showed a
    // blank page until the data arrived. 0ms means the placeholder appears straight away.
    defaultPendingComponent: AppLoading,
    defaultPendingMs: 0,
    defaultPendingMinMs: 300,
  });

  return router;
};
