import { queryOptions } from "@tanstack/react-query";

import { getPublicVsl, listVslPlayers } from "./vsl.functions";

export const VSL_KEY = ["vsl-players"] as const;

export const vslListOptions = (limit: number) =>
  queryOptions({
    queryKey: [...VSL_KEY, "list", limit] as const,
    queryFn: () => listVslPlayers({ data: { limit } }),
  });

export const vslPublicOptions = (id: string) =>
  queryOptions({
    queryKey: [...VSL_KEY, "public", id] as const,
    queryFn: () => getPublicVsl({ data: { id } }),
  });
