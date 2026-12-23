import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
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
      .not("published_at", "is", null)
      // Fora do ar é fora do ar: o documento continua gravado, a porta é que está fechada.
      .eq("active", true);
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
      .not("published_at", "is", null)
      .eq("active", true);
    const { data: row } = await (
      UUID.test(data.handle) ? query.eq("id", data.handle) : query.ilike("slug", data.handle)
    ).maybeSingle();
    if (!row?.published) return { saved: 0 };
    const funnelId = row.id;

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

    // `upsert` com `ignoreDuplicates` em vez de `insert`: um lote reenviado — rede má,
    // separador recarregado — deixava de entrar inteiro só porque um dos acontecimentos já
    // cá estava. Assim entram os novos, os repetidos ficam de fora, e o que volta é a lista
    // dos que são mesmo novos. É essa lista que manda as conversões: uma por acontecimento,
    // nunca duas.
    const { data: fresh, error } = await supabaseAdmin
      .from("quiz_events")
      .upsert(rows, { onConflict: "funnel_id,id", ignoreDuplicates: true })
      .select("id");
    if (error) {
      console.error("collectQuizEvents failed", error);
      return { saved: 0 };
    }

    const isNew = new Set((fresh ?? []).map((event) => event.id));
    await sendConversions(
      funnelId,
      row.published,
      data.events,
      rows.filter((event) => event.type === "conversion" && isNew.has(event.id)),
    );
    return { saved: (fresh ?? []).length };
  });

/**
 * As APIs de conversão da Meta e do TikTok, chamadas do servidor.
 *
 * O navegador dispara o pixel e diz ao servidor o nome do evento e o identificador. O
 * servidor confirma que o dono escolheu esse evento neste quiz, tira o valor do quiz e não
 * do navegador, junta o token, o endereço e o nome do navegador, e envia. Os dois lados usam
 * o mesmo identificador, por isso a plataforma conta uma vez só.
 *
 * Nada disto pode travar a resposta ao visitante nem rebentar com ela: o que falhar fica no
 * registo do servidor e a página segue.
 */
async function sendConversions(
  funnelId: string,
  published: unknown,
  raw: NonNullable<Json>[],
  events: { id: string; sid: string; vid: string; data: Json; at: string }[],
): Promise<void> {
  if (events.length === 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendConversion } = await import("./core/server/conversions.js");
    const { migrate } = await import("./core/shared/schema.js");
    const { readToken } = await import("./quiz-tracking.server");

    const funnel = migrate(structuredClone(published)) as {
      settings: { matchContacts?: boolean };
    };
    const request = getRequest();
    const header = (name: string) => request?.headers.get(name) ?? "";
    const ip = header("x-forwarded-for").split(",")[0]?.trim() || header("x-real-ip");
    const userAgent = header("user-agent");
    // Só o que a plataforma reconhece como seu. Nada disto é guardado: vai e desaparece.
    const cookie = (value: unknown) =>
      /^[\w.-]{1,600}$/.test(String(value ?? "")) ? String(value) : undefined;

    for (const event of events) {
      const sent = (raw.find((x) => (x as { id?: string }).id === event.id) ?? {}) as {
        data?: Record<string, unknown>;
      };
      const { data: session } = await supabaseAdmin
        .from("quiz_events")
        .select("type,data")
        .eq("funnel_id", funnelId)
        .eq("sid", event.sid);

      const past = session ?? [];
      const order = past.filter((x) => x.type === "order").at(-1)?.data as
        { order?: unknown } | undefined;
      // Os campos do contacto só entram quando o dono ligou "melhorar a correspondência".
      const fields = funnel.settings.matchContacts
        ? Object.assign(
            {},
            ...past
              .filter((x) => x.type === "lead")
              .map((x) => (x.data as { fields?: unknown })?.fields ?? {}),
          )
        : {};

      const results = await sendConversion({
        funnel,
        order: order?.order,
        getToken: (_id: string, channel: string, pixelId: string) =>
          readToken(funnelId, channel, pixelId),
        hit: {
          ...(event.data as Record<string, unknown>),
          at: new Date(event.at).getTime(),
          fbp: cookie(sent.data?.["fbp"]),
          fbc: cookie(sent.data?.["fbc"]),
          ttp: cookie(sent.data?.["ttp"]),
          ttclid: cookie(sent.data?.["ttclid"]),
        },
        person: { ip, userAgent, vid: event.vid, fields },
      });
      for (const result of results)
        if (!result.ok) console.error("conversion refused", result.channel, result.message);
    }
  } catch (error) {
    console.error("sendConversions failed", error);
  }
}
