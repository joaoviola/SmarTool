import { queryOptions } from "@tanstack/react-query";

import type { FunnelScope } from "./funnels";
import { getFunnel, listFunnels } from "./funnels.functions";

export const FUNNELS_KEY = ["funnels"] as const;

export const funnelsListOptions = (limit: number, scope: FunnelScope = "active") =>
  queryOptions({
    queryKey: [...FUNNELS_KEY, "list", scope, limit] as const,
    queryFn: () => listFunnels({ data: { limit, scope } }),
  });

export const funnelDetailOptions = (id: string) =>
  queryOptions({
    queryKey: [...FUNNELS_KEY, "detail", id] as const,
    queryFn: () => getFunnel({ data: { id } }),
    staleTime: 5_000,
  });
