import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseTracking, trackingSchema, type PageTracking } from "@/features/page-studio/pages";
import type { Json } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  cleanSlug,
  MAX_VSL_TITLE,
  parseSettings,
  storeVideo,
  vslSettingsSchema,
  type VslPlayer,
} from "./vsl";

/**
 * Storing VSL players. Reading one is open on purpose — the published page is embedded where
 * nobody is signed in — while creating and changing one stays with the owner.
 */

const COLUMNS =
  "id,title,video_id,settings,tracking,active,slug,seo_title,seo_description,seo_image,updated_at";

export const listVslPlayers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ limit: z.number().int().min(1).max(200) }).parse(data))
  .handler(async ({ data, context }): Promise<{ players: VslPlayer[] }> => {
    const { data: rows, error } = await context.supabase
      .from("vsl_players")
      .select(COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(data.limit);
    if (error) {
      console.error("listVslPlayers failed", error);
      throw new Error("Could not load the players");
    }
    return {
      players: (rows ?? []).map((row) => ({
        id: row.id,
        title: row.title,
        videoId: row.video_id,
        settings: parseSettings(row.settings),
        tracking: parseTracking(row.tracking),
        active: row.active ?? true,
        slug: row.slug ?? "",
        seo: {
          title: row.seo_title ?? "",
          description: row.seo_description ?? "",
          image: row.seo_image ?? "",
        },
        updatedAt: row.updated_at,
      })),
    };
  });

export const createVslPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ title: z.string().trim().min(1).max(MAX_VSL_TITLE) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { data: row, error } = await context.supabase
      .from("vsl_players")
      .insert({ user_id: context.userId, title: data.title })
      .select("id")
      .single();
    if (error) {
      console.error("createVslPlayer failed", error);
      throw new Error("Could not create the player");
    }
    return { id: row.id };
  });

export const saveVslPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.uuid(),
        title: z.string().trim().min(1).max(MAX_VSL_TITLE),
        video: z.string().trim().max(2048),
        settings: vslSettingsSchema,
        tracking: trackingSchema,
        active: z.boolean(),
        slug: z.string(),
        seo: z.object({ title: z.string(), description: z.string(), image: z.string() }),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { error } = await context.supabase
      .from("vsl_players")
      .update({
        title: data.title,
        video_id: storeVideo(data.video),
        settings: data.settings as unknown as NonNullable<Json>,
        tracking: data.tracking as unknown as NonNullable<Json>,
        active: data.active,
        // Empty means "no chosen name"; the partial index only guards real ones.
        slug: cleanSlug(data.slug) || null,
        seo_title: data.seo.title.slice(0, 120),
        seo_description: data.seo.description.slice(0, 300),
        seo_image: data.seo.image.slice(0, 2048),
      })
      .eq("id", data.id);
    if (error) {
      // 23505 is the unique index: that name already belongs to another page.
      if (error.code === "23505") throw new Error("slug-taken");
      console.error("saveVslPlayer failed", error);
      throw new Error("Could not save the player");
    }
    return { ok: true };
  });

export const deleteVslPlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("vsl_players").delete().eq("id", data.id);
    if (error) {
      console.error("deleteVslPlayer failed", error);
      throw new Error("Could not delete the player");
    }
    return { ok: true };
  });

/** The published page. No login: this is what a visitor's browser asks for. */
export const getPublicVsl = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().min(1).max(80) }).parse(data))
  .handler(
    async ({
      data,
    }): Promise<{
      title: string;
      videoId: string;
      settings: ReturnType<typeof parseSettings>;
      tracking: PageTracking;
      active: boolean;
      seo: { title: string; description: string; image: string };
    }> => {
      // Read with the service role: the visitor has no session, and the row's own policy
      // already allows anyone to read a published player.
      // The address is either the uuid it was born with or the name the owner chose.
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        data.id,
      );
      const query = supabaseAdmin.from("vsl_players").select(COLUMNS);
      const { data: row, error } = await (
        isUuid ? query.eq("id", data.id) : query.ilike("slug", cleanSlug(data.id))
      ).maybeSingle();
      if (error) {
        console.error("getPublicVsl failed", error);
        throw new Error("Could not load the player");
      }
      if (!row) throw notFound();
      return {
        title: row.title,
        videoId: row.video_id,
        settings: parseSettings(row.settings),
        tracking: parseTracking(row.tracking),
        active: row.active ?? true,
        seo: {
          title: row.seo_title ?? "",
          description: row.seo_description ?? "",
          image: row.seo_image ?? "",
        },
      };
    },
  );
