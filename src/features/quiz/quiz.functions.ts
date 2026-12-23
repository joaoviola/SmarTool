import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import { cleanSlug, MAX_QUIZ_NAME, quizLegalSchema, type QuizFunnel, type QuizStats } from "./quiz";

/**
 * Cada uma destas pede o dono antes de escrever. As políticas da base já o exigem, mas uma
 * segunda fechadura no servidor custa nada e apanha o dia em que uma política for mexida.
 */
const COLUMNS = "id,name,slug,draft,published,published_at,revision,updated_at,active";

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
        active: row.active ?? true,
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

/**
 * O rascunho de um quiz, para a janela de teste.
 *
 * O botão Testar abre a página a sério num separador novo, em vez de um telemóvel desenhado
 * dentro de uma caixa — é a única forma de ver como fica num ecrã grande. Essa página não é
 * pública: lê o rascunho, que só o dono pode ver, e por isso passa por aqui.
 */
export const loadQuizDraft = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ name: string; draft: Json } | null> => {
    const { data: row, error } = await context.supabase
      .from("quiz_funnels")
      .select("name,draft")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error("loadQuizDraft failed", error);
      return null;
    }
    return row ? { name: row.name ?? "", draft: row.draft } : null;
  });

/**
 * Põe um quiz no ar ou tira-o, sem lhe tocar no que está publicado.
 *
 * Despublicar apagando a data perdia a cópia congelada, e voltar a pôr no ar obrigava a
 * publicar outra vez — quem tivesse o link via um quiz diferente do que lhe tinham mandado.
 * Isto fecha a porta e deixa a casa como estava.
 */
export const setQuizLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid(), active: z.boolean() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { error } = await context.supabase
      .from("quiz_funnels")
      .update({ active: data.active })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) {
      console.error("setQuizLive failed", error);
      throw new Error("Could not change the quiz");
    }
    return { ok: true };
  });

/** Até 4 MB: acima disso é uma fotografia que ninguém quis encolher, e o quiz fica lento. */
const MAX_IMAGE = 4 * 1024 * 1024;

export const uploadQuizImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        name: z.string().max(200),
        type: z.string().max(100),
        bytes: z.array(z.number().int().min(0).max(255)).max(MAX_IMAGE),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ url: string }> => {
    if (!data.type.startsWith("image/")) throw new Error("not-an-image");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Debaixo do identificador do dono: o nome do ficheiro vem do navegador e não pode
    // decidir onde a coisa vai parar.
    const ending = (data.name.split(".").pop() ?? "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 5);
    const path = `${context.userId}/${crypto.randomUUID()}.${ending || "jpg"}`;

    const { error } = await supabaseAdmin.storage
      .from("quiz-images")
      .upload(path, new Uint8Array(data.bytes), { contentType: data.type, upsert: false });
    if (error) {
      console.error("uploadQuizImage failed", error);
      throw new Error("Could not upload the image");
    }
    const { data: pub } = supabaseAdmin.storage.from("quiz-images").getPublicUrl(path);
    return { url: pub.publicUrl };
  });

/**
 * Os acontecimentos de um quiz, para os Resultados, os Contactos e as Encomendas.
 *
 * O núcleo calcula tudo a partir desta lista: visitas, taxa de interacção, taxa de
 * conclusão, quem deixou contacto e o que encomendou. Enquanto isto devolvia uma lista
 * vazia, a recolha funcionava — os acontecimentos entravam na base — e as três vistas
 * mostravam zeros, como se ninguém tivesse passado por lá.
 */
export const loadQuizEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ events: Json[] }> => {
    // Pelo dono, não só pelo funil: a política da base já o exige, e uma segunda fechadura
    // custa nada.
    const { data: mine } = await context.supabase
      .from("quiz_funnels")
      .select("id")
      .eq("id", data.id)
      .maybeSingle();
    if (!mine) return { events: [] };

    const { data: rows, error } = await context.supabase
      .from("quiz_events")
      .select("id,sid,vid,type,step_id,block_id,data,at")
      .eq("funnel_id", data.id)
      .order("at", { ascending: true })
      .limit(20000);
    if (error) {
      console.error("loadQuizEvents failed", error);
      return { events: [] };
    }
    return {
      events: (rows ?? []).map((row) => ({
        id: row.id,
        sid: row.sid,
        vid: row.vid,
        type: row.type,
        stepId: row.step_id ?? undefined,
        blockId: row.block_id ?? undefined,
        data: row.data ?? {},
        // O núcleo conta em milissegundos; a base guarda a data por extenso.
        at: new Date(row.at).getTime(),
      })) as Json[],
    };
  });

/**
 * Os números que cada cartão da lista mostra, sem trazer os acontecimentos todos.
 *
 * Trazer tudo para contar quatro números seria pedir à base dezenas de milhares de linhas
 * de cada vez que a lista abre, e a lista abre sozinha de dez em dez segundos.
 */
export const loadQuizStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ stats: Record<string, QuizStats> }> => {
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: rows, error } = await context.supabase
      .from("quiz_events")
      .select("funnel_id,sid,type,at")
      .gte("at", since)
      .limit(50000);
    if (error) {
      console.error("loadQuizStats failed", error);
      return { stats: {} };
    }

    const now = Date.now();
    const per = new Map<
      string,
      {
        visits: Set<string>;
        acted: Set<string>;
        done: Set<string>;
        leads: number;
        orders: number;
        live: Set<string>;
      }
    >();
    for (const row of rows ?? []) {
      const key = row.funnel_id;
      let box = per.get(key);
      if (!box) {
        box = {
          visits: new Set(),
          acted: new Set(),
          done: new Set(),
          leads: 0,
          orders: 0,
          live: new Set(),
        };
        per.set(key, box);
      }
      box.visits.add(row.sid);
      // Interagiu é ter feito alguma coisa além de abrir a página.
      if (["answer", "lead", "click", "order", "start"].includes(row.type)) box.acted.add(row.sid);
      if (row.type === "complete") box.done.add(row.sid);
      if (row.type === "lead") box.leads += 1;
      if (row.type === "order") box.orders += 1;
      if (now - new Date(row.at).getTime() < 60_000) box.live.add(row.sid);
    }

    const stats: Record<string, QuizStats> = {};
    for (const [id, box] of per) {
      const visits = box.visits.size || 1;
      stats[id] = {
        visits: box.visits.size,
        leads: box.leads,
        orders: box.orders,
        interactionRate: box.acted.size / visits,
        completionRate: box.done.size / visits,
        now: box.live.size,
      };
    }
    return { stats };
  });
