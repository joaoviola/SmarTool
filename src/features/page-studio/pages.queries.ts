import { queryOptions } from "@tanstack/react-query";

import { getStudioPage, listStudioPages } from "./pages.functions";

export const STUDIO_PAGES_KEY = ["studio-pages"] as const;

export const studioPagesListOptions = (limit: number) =>
  queryOptions({
    queryKey: [...STUDIO_PAGES_KEY, "list", limit] as const,
    queryFn: () => listStudioPages({ data: { limit } }),
  });

export const studioPageOptions = (id: string) =>
  queryOptions({
    queryKey: [...STUDIO_PAGES_KEY, "detail", id] as const,
    queryFn: () => getStudioPage({ data: { id } }),
    staleTime: 5_000,
  });
