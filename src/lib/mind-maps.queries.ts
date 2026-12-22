import { queryOptions } from "@tanstack/react-query";

import type { MindMapFilter } from "./mind-map-filters";
import { getMindMap, getSharedMindMap, listMindMaps } from "./mind-maps.functions";

export const MIND_MAPS_KEY = ["mind-maps"] as const;
export const MIND_MAPS_PAGE_SIZE = 24;

export interface MindMapListParams {
  search: string;
  filter: MindMapFilter;
  limit: number;
}

export const mindMapsListOptions = (params: MindMapListParams) =>
  queryOptions({
    queryKey: [...MIND_MAPS_KEY, "list", params] as const,
    queryFn: () => listMindMaps({ data: params }),
  });

export const mindMapDetailOptions = (id: string) =>
  queryOptions({
    queryKey: [...MIND_MAPS_KEY, "detail", id] as const,
    queryFn: () => getMindMap({ data: { id } }),
    staleTime: 5_000,
  });

export const sharedMindMapOptions = (token: string) =>
  queryOptions({
    queryKey: ["shared-mind-map", token] as const,
    queryFn: () => getSharedMindMap({ data: { token } }),
    staleTime: 30_000,
  });
