import { notFound } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json, TablesUpdate } from "@/integrations/supabase/types";

import {
  buildPreview,
  createInitialContent,
  escapeLikePattern,
  MAX_TITLE_LENGTH,
  mindMapContentSchema,
  mindMapTitleSchema,
  parseStoredContent,
  SHARE_TOKEN_PATTERN,
  type MindMapDetail,
  type MindMapListItem,
  type MindMapSummary,
  type SharedMindMap,
} from "./mind-maps";
import { MIND_MAP_FILTERS } from "./mind-map-filters";

type ContentJson = NonNullable<Json>;

const SUMMARY_COLUMNS = "id,title,is_favorite,updated_at,share_token";

interface SummaryRow {
  id: string;
  title: string;
  is_favorite: boolean;
  updated_at: string;
  share_token: string | null;
}

function toSummary(row: SummaryRow): MindMapSummary {
  return {
    id: row.id,
    title: row.title,
    isFavorite: row.is_favorite,
    isShared: row.share_token !== null,
    updatedAt: row.updated_at,
  };
}

const idInput = z.object({ id: z.uuid() });

const listInput = z.object({
  search: z.string().trim().max(MAX_TITLE_LENGTH),
  filter: z.enum(MIND_MAP_FILTERS),
  limit: z.number().int().min(1).max(200),
});

export const listMindMaps = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => listInput.parse(data))
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("mind_maps")
      .select(`${SUMMARY_COLUMNS},content`)
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .order("id")
      .limit(data.limit + 1);
    if (data.search) query = query.ilike("title", `%${escapeLikePattern(data.search)}%`);
    if (data.filter === "favorites") query = query.eq("is_favorite", true);
    if (data.filter === "shared") query = query.not("share_token", "is", null);

    const { data: rows, error } = await query;
    if (error) {
      console.error("listMindMaps failed", error);
      throw new Error("Could not load mind maps");
    }
    const maps: MindMapListItem[] = rows.slice(0, data.limit).map((row) => ({
      ...toSummary(row),
      preview: buildPreview(parseStoredContent(row.content, row.title)),
    }));
    return { maps, hasMore: rows.length > data.limit };
  });

export const getMindMap = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }): Promise<MindMapDetail> => {
    const { data: row, error } = await context.supabase
      .from("mind_maps")
      .select(`${SUMMARY_COLUMNS},content`)
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error("getMindMap failed", error);
      throw new Error("Could not load the mind map");
    }
    if (!row) throw notFound();
    return {
      ...toSummary(row),
      shareToken: row.share_token,
      content: parseStoredContent(row.content, row.title),
    };
  });
export const createMindMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ title: mindMapTitleSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("mind_maps")
      .insert({
        user_id: context.userId,
        title: data.title,
        content: createInitialContent(data.title) as ContentJson,
      })
      .select("id")
      .single();
    if (error) {
      console.error("createMindMap failed", error);
      throw new Error("Could not create the mind map");
    }
    return { id: row.id };
  });

const updateInput = z.object({
  id: z.uuid(),
  title: mindMapTitleSchema.optional(),
  isFavorite: z.boolean().optional(),
  content: mindMapContentSchema.optional(),
});

export const updateMindMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => updateInput.parse(data))
  .handler(async ({ data, context }): Promise<MindMapSummary> => {
    const patch: TablesUpdate<"mind_maps"> = {};
    if (data.title !== undefined) patch.title = data.title;
    if (data.isFavorite !== undefined) patch.is_favorite = data.isFavorite;
    if (data.content !== undefined) patch.content = data.content as ContentJson;
    if (Object.keys(patch).length === 0) throw new Error("Nothing to update");

    const { data: row, error } = await context.supabase
      .from("mind_maps")
      .update(patch)
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select(SUMMARY_COLUMNS)
      .maybeSingle();
    if (error) {
      console.error("updateMindMap failed", error);
      throw new Error("Could not save the mind map");
    }
    if (!row) throw notFound();
    return toSummary(row);
  });

export const deleteMindMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("mind_maps")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      console.error("deleteMindMap failed", error);
      throw new Error("Could not delete the mind map");
    }
    return { id: data.id };
  });

function newShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Turning the link off forgets its address; turning it on again creates a new one. */
export const setMindMapSharing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid(), enabled: z.boolean() }).parse(data))
  .handler(async ({ data, context }): Promise<{ shareToken: string | null }> => {
    if (data.enabled) {
      const { data: current, error: readError } = await context.supabase
        .from("mind_maps")
        .select("share_token")
        .eq("id", data.id)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (readError) {
        console.error("setMindMapSharing read failed", readError);
        throw new Error("Could not change sharing");
      }
      if (!current) throw notFound();
      if (current.share_token) return { shareToken: current.share_token };
    }

    const { data: row, error } = await context.supabase
      .from("mind_maps")
      .update({ share_token: data.enabled ? newShareToken() : null })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("share_token")
      .maybeSingle();
    if (error) {
      console.error("setMindMapSharing failed", error);
      throw new Error("Could not change sharing");
    }
    if (!row) throw notFound();
    return { shareToken: row.share_token };
  });

/** Public: anyone holding the link reads that one map, and nothing else. */
export const getSharedMindMap = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ token: z.string().regex(SHARE_TOKEN_PATTERN) }).parse(data))
  .handler(async ({ data }): Promise<SharedMindMap> => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    const url = process.env["SUPABASE_URL"];
    if (!key || !url) throw new Error("Backend is not configured");
    const publicClient = createClient<Database>(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        // Opaque sb_ keys are not JWTs: send them as apikey only.
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const { data: rows, error } = await publicClient.rpc("get_shared_mind_map", {
      p_token: data.token,
    });
    if (error) {
      console.error("getSharedMindMap failed", error);
      throw new Error("Could not load the shared mind map");
    }
    const row = rows[0];
    if (!row) throw notFound();
    return {
      title: row.title,
      updatedAt: row.updated_at,
      content: parseStoredContent(row.content, row.title),
    };
  });
