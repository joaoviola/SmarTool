import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  MAX_CHAT_TITLE_LENGTH,
  parseStoredMessages,
  previewOf,
  type FunnelChatDetail,
  type FunnelChatSummary,
} from "./funnel-chats";

/**
 * Reading and tidying conversations. Writing a new turn belongs to the assistant itself
 * (see funnel-ai.functions.ts), so a thread is only ever appended to by the code that
 * produced the answer.
 */

const CHAT_COLUMNS = "id,title,updated_at,funnel_id,messages";

export const listFunnelChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ limit: z.number().int().min(1).max(200) }).parse(data))
  .handler(async ({ data, context }): Promise<{ chats: FunnelChatSummary[] }> => {
    const { data: rows, error } = await context.supabase
      .from("funnel_chats")
      .select(CHAT_COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(data.limit);
    if (error) {
      console.error("listFunnelChats failed", error);
      throw new Error("Could not load the conversations");
    }
    const chats = (rows ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      funnelId: row.funnel_id,
      preview: previewOf(parseStoredMessages(row.messages)),
    }));
    return { chats };
  });

export const getFunnelChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<FunnelChatDetail> => {
    const { data: row, error } = await context.supabase
      .from("funnel_chats")
      .select(CHAT_COLUMNS)
      .eq("id", data.id)
      .maybeSingle();
    if (error) {
      console.error("getFunnelChat failed", error);
      throw new Error("Could not load the conversation");
    }
    if (!row) throw notFound();
    const messages = parseStoredMessages(row.messages);
    return {
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      funnelId: row.funnel_id,
      preview: previewOf(messages),
      messages,
    };
  });

export const renameFunnelChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({ id: z.uuid(), title: z.string().trim().min(1).max(MAX_CHAT_TITLE_LENGTH) })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("funnel_chats")
      .update({ title: data.title })
      .eq("id", data.id);
    if (error) {
      console.error("renameFunnelChat failed", error);
      throw new Error("Could not rename the conversation");
    }
    return { ok: true };
  });

/** Deleting a conversation leaves the funnels it created alone; they live in their own list. */
export const deleteFunnelChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("funnel_chats").delete().eq("id", data.id);
    if (error) {
      console.error("deleteFunnelChat failed", error);
      throw new Error("Could not delete the conversation");
    }
    return { ok: true };
  });
