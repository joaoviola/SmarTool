import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json, TablesUpdate } from "@/integrations/supabase/types";

import { createFunnel, type FunnelDoc } from "./core/index.js";
import {
  FUNNEL_SCOPES,
  MAX_FUNNEL_TITLE_LENGTH,
  parseStoredFunnel,
  type FunnelDetail,
  type FunnelListItem,
} from "./funnels";

type ContentJson = NonNullable<Json>;

const titleSchema = z.string().trim().min(1).max(MAX_FUNNEL_TITLE_LENGTH);
const idInput = z.object({ id: z.uuid() });

const SUMMARY_COLUMNS = "id,title,is_favorite,updated_at,status,deleted_at";

export const listFunnels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ limit: z.number().int().min(1).max(200), scope: z.enum(FUNNEL_SCOPES) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("funnels").select(`${SUMMARY_COLUMNS},content`);

    // The bin is the only place deleted funnels show up; everywhere else they stay hidden.
    if (data.scope === "trash") {
      query = query.not("deleted_at", "is", null).order("deleted_at", { ascending: false });
    } else {
      query = query
        .is("deleted_at", null)
        .eq("status", data.scope === "draft" ? "draft" : "published")
        .order("updated_at", { ascending: false });
    }

    const { data: rows, error } = await query.limit(data.limit);
    if (error) {
      console.error("listFunnels failed", error);
      throw new Error("Could not load the funnels");
    }
    const funnels: FunnelListItem[] = (rows ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      isFavorite: row.is_favorite,
      updatedAt: row.updated_at,
      status: row.status === "published" ? "published" : "draft",
      deletedAt: row.deleted_at,
      preview: parseStoredFunnel(row.content, row.title),
    }));
    return { funnels };
  });

export const getFunnel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }): Promise<FunnelDetail> => {
    const { data: row, error } = await context.supabase
      .from("funnels")
      .select(`${SUMMARY_COLUMNS},content`)
      .eq("id", data.id)
      .maybeSingle();
    if (error) {
      console.error("getFunnel failed", error);
      throw new Error("Could not load the funnel");
    }
    if (!row) throw notFound();
    return {
      id: row.id,
      title: row.title,
      isFavorite: row.is_favorite,
      updatedAt: row.updated_at,
      status: row.status === "published" ? "published" : "draft",
      deletedAt: row.deleted_at,
      content: parseStoredFunnel(row.content, row.title),
    };
  });

export const createFunnelRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        title: titleSchema,
        content: z.unknown().optional(),
        status: z.enum(["draft", "published"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const doc = (data.content as FunnelDoc | undefined) ?? createFunnel({ name: data.title });
    const { data: row, error } = await context.supabase
      .from("funnels")
      .insert({
        user_id: context.userId,
        title: data.title,
        status: data.status ?? "draft",
        content: doc as unknown as ContentJson,
      })
      .select("id")
      .single();
    if (error) {
      console.error("createFunnel failed", error);
      throw new Error("Could not create the funnel");
    }
    return { id: row.id };
  });

export const updateFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.uuid(),
        title: titleSchema.optional(),
        isFavorite: z.boolean().optional(),
        status: z.enum(["draft", "published"]).optional(),
        content: z.unknown().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const patch: TablesUpdate<"funnels"> = {};
    if (data.title !== undefined) patch.title = data.title;
    if (data.isFavorite !== undefined) patch.is_favorite = data.isFavorite;
    if (data.status !== undefined) patch.status = data.status;
    if (data.content !== undefined) patch.content = data.content as ContentJson;
    if (Object.keys(patch).length === 0) return { ok: true };

    const { error } = await context.supabase
      .from("funnels")
      .update(patch)
      .eq("id", data.id)
      .is("deleted_at", null);
    if (error) {
      console.error("updateFunnel failed", error);
      throw new Error("Could not save the funnel");
    }
    return { ok: true };
  });

/** Copy of a funnel, always as a draft, so the original is never disturbed. */
export const duplicateFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid(), title: titleSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: source, error: readError } = await context.supabase
      .from("funnels")
      .select("content")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !source) {
      console.error("duplicateFunnel read failed", readError);
      throw new Error("Could not read the funnel");
    }
    const { data: row, error } = await context.supabase
      .from("funnels")
      .insert({
        user_id: context.userId,
        title: data.title,
        status: "draft",
        content: source.content,
      })
      .select("id")
      .single();
    if (error) {
      console.error("duplicateFunnel failed", error);
      throw new Error("Could not duplicate the funnel");
    }
    return { id: row.id };
  });

/** Moves to the bin. Nothing is destroyed here; purgeFunnel is the only irreversible step. */
export const trashFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("funnels")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) {
      console.error("trashFunnel failed", error);
      throw new Error("Could not move the funnel to the bin");
    }
    return { ok: true };
  });

export const restoreFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("funnels")
      .update({ deleted_at: null })
      .eq("id", data.id);
    if (error) {
      console.error("restoreFunnel failed", error);
      throw new Error("Could not restore the funnel");
    }
    return { ok: true };
  });

/** Permanent. Guarded so it can only ever touch a funnel already sitting in the bin. */
export const purgeFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("funnels")
      .delete()
      .eq("id", data.id)
      .not("deleted_at", "is", null);
    if (error) {
      console.error("purgeFunnel failed", error);
      throw new Error("Could not delete the funnel");
    }
    return { ok: true };
  });

export const emptyFunnelTrash = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("funnels").delete().not("deleted_at", "is", null);
    if (error) {
      console.error("emptyFunnelTrash failed", error);
      throw new Error("Could not empty the bin");
    }
    return { ok: true };
  });
