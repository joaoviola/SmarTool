import { queryOptions } from "@tanstack/react-query";

import { getFunnelChat, listFunnelChats } from "./funnel-chats.functions";

export const FUNNEL_CHATS_KEY = ["funnel-chats"] as const;

export const funnelChatsListOptions = (limit: number) =>
  queryOptions({
    queryKey: [...FUNNEL_CHATS_KEY, "list", limit] as const,
    queryFn: () => listFunnelChats({ data: { limit } }),
  });

export const funnelChatOptions = (id: string) =>
  queryOptions({
    queryKey: [...FUNNEL_CHATS_KEY, "detail", id] as const,
    queryFn: () => getFunnelChat({ data: { id } }),
    staleTime: 5_000,
  });
