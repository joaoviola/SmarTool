import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import { cleanSlug, MAX_QUIZ_NAME, quizLegalSchema, type QuizFunnel } from "./quiz";

/**
 * Cada uma destas pede o dono antes de escrever. As políticas da base já o exigem, mas uma
 * segunda fechadura no servidor custa nada e apanha o dia em que uma política for mexida.
 */
const COLUMNS = "id,name,slug,draft,published,published_at,revision,updated_at";

export const listQuizFunnels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ funnels: QuizFunnel[] }> => {
    const { data: rows, error } = await context.supabase
      .from("quiz_funnels")
      .select(COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) {
      console.error("listQuizFunnels failed", error);
      throw new Error("Could not load the quizzes");
    }
    return {
      funnels: (rows ?? []).map((row) => ({
        id: row.id,
        name: row.name ?? "",
        slug: row.slug ?? "",
        draft: row.draft,
        published: row.published,
        publishedAt: row.published_at,
        revision: row.revision ?? 1,
        updatedAt: row.updated_at,
      })),
    };
  });

export const createQuizFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        name: z.string().trim().min(1).max(MAX_QUIZ_NAME),
        draft: z.custom<NonNullable<Json>>(() => true),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { data: row, error } = await context.supabase
      .from("quiz_funnels")
      .insert({
        user_id: context.userId,
        name: data.name,
        draft: data.draft,
      })
      .select("id")
      .single();
    if (error || !row) {
      console.error("createQuizFunnel failed", error);
      throw new Error("Could not create the quiz");
    }
    return { id: row.id };
  });

export const saveQuizFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.uuid(),
        name: z.string().trim().min(1).max(MAX_QUIZ_NAME),
        slug: z.string().max(80),
        draft: z.custom<NonNullable<Json>>(() => true),
        legal: quizLegalSchema,
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    // O rodapé legal viaja dentro do documento, para a página publicada o levar sem precisar
    // de uma segunda consulta e para ficar guardado com a revisão a que pertence.
    const draft = { ...(data.draft as Record<string, unknown>), legal: data.legal };
    const { error } = await context.supabase
      .from("quiz_funnels")
      .update({
        name: data.name,
        slug: cleanSlug(data.slug) || null,
        draft: draft as NonNullable<Json>,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      if (error.code === "23505") throw new Error("slug-taken");
      console.error("saveQuizFunnel failed", error);
      throw new Error("Could not save the quiz");
    }
    return { ok: true };
  });

export const deleteQuizFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { error } = await context.supabase
      .from("quiz_funnels")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      console.error("deleteQuizFunnel failed", error);
      throw new Error("Could not delete the quiz");
    }
    return { ok: true };
  });

export const publishQuizFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.uuid(), draft: z.custom<NonNullable<Json>>(() => true) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ url: string }> => {
    // O que é publicado é uma cópia congelada: editar o rascunho a seguir não muda o que
    // está no ar até se voltar a publicar.
    const { data: row, error } = await context.supabase
      .from("quiz_funnels")
      .update({
        published: data.draft,
        published_at: new Date().toISOString(),
        revision: 1,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select("id,slug")
      .single();
    if (error || !row) {
      console.error("publishQuizFunnel failed", error);
      throw new Error("Could not publish the quiz");
    }
    const base = typeof window === "undefined" ? "" : window.location.origin;
    return { url: `${base}/q/${row.slug || row.id}` };
  });
