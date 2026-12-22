import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { Json } from "@/integrations/supabase/types";

/**
 * O lado público do quiz: ler o que está publicado e guardar o que lá acontece.
 *
 * Corre com a service role porque o visitante não tem sessão. Por isso cada consulta filtra
 * sempre por `published_at not null`: um rascunho não existe para o público, e a chave que
 * ignora as políticas não pode ser a porta por onde ele sai.
 */

type Found = {
  found: true;
  handle: string;
  funnel: Json;
  title: string;
  description: string;
  image: string;
  background: string;
};
type Missing = { found: false; handle: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getPublicQuiz = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ handle: z.string().min(1).max(80) }).parse(data))
  .handler(async ({ data }): Promise<Found | Missing> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { publicFunnel } = await import("./core/shared/publish.js");

    const query = supabaseAdmin
      .from("quiz_funnels")
      .select("id,slug,published")
      .not("published_at", "is", null);
    const { data: row } = await (
      UUID.test(data.handle) ? query.eq("id", data.handle) : query.ilike("slug", data.handle)
    ).maybeSingle();

    if (!row?.published) return { found: false, handle: data.handle };

    // `publicFunnel` deixa de fora tudo o que é do dono: webhooks, segredos, notas.
    const funnel = publicFunnel(row.published) as Record<string, unknown>;
    const settings = (funnel["settings"] ?? {}) as Record<string, string>;
    const theme = (funnel["theme"] ?? {}) as Record<string, string>;
    const image = settings["image"] ?? "";
    const background = theme["bg"] ?? "";
    return {
      found: true,
      handle: data.handle,
      funnel: funnel as Json,
      title: settings["title"] || String(funnel["name"] ?? "Quiz"),
      description: settings["description"] ?? "",
      image: image.startsWith("https://") ? image : "",
      background: /^#[0-9a-f]{3,8}$/i.test(background) ? background : "#ffffff",
    };
  });

export const collectQuizEvents = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        handle: z.string().min(1).max(80),
        events: z.array(z.custom<NonNullable<Json>>(() => true)).max(50),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<{ saved: number }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { cleanEvent } = await import("./core/server/collect.js");

    const query = supabaseAdmin
      .from("quiz_funnels")
      .select("id,published")
      .not("published_at", "is", null);
    const { data: row } = await (
      UUID.test(data.handle) ? query.eq("id", data.handle) : query.ilike("slug", data.handle)
    ).maybeSingle();
    if (!row?.published) return { saved: 0 };

    // O núcleo valida cada acontecimento contra o próprio quiz: um visitante não consegue
    // inventar uma etapa, um bloco ou uma pontuação que não existam.
    const rows = data.events
      .map((event) => cleanEvent(row.published, event) as Record<string, unknown> | null)
      .filter((event): event is Record<string, unknown> => Boolean(event))
      .map((event) => ({
        funnel_id: row.id,
        id: String(event["id"] ?? ""),
        sid: String(event["sid"] ?? ""),
        vid: String(event["vid"] ?? ""),
        type: String(event["type"] ?? ""),
        step_id: (event["stepId"] as string | undefined) ?? null,
        block_id: (event["blockId"] as string | undefined) ?? null,
        data: (event["data"] ?? {}) as Json,
        at: new Date(Number(event["at"]) || Date.now()).toISOString(),
      }))
      .filter((event) => event.id && event.type);

    if (rows.length === 0) return { saved: 0 };
    const { error } = await supabaseAdmin.from("quiz_events").insert(rows);
    // 23505 é a chave primária a fazer o seu trabalho: este lote já cá estava.
    if (error && error.code !== "23505") {
      console.error("collectQuizEvents failed", error);
      return { saved: 0 };
    }
    return { saved: rows.length };
  });
