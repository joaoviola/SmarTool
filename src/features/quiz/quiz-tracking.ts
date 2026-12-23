import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Os tokens das APIs de conversão da Meta e do TikTok.
 *
 * Os pixels ficam onde o núcleo já os guarda: dentro de cada quiz, em `settings.tracking`.
 * Cada quiz tem os seus, quantos forem precisos, e cada pixel tem o seu token — é assim que
 * as plataformas os emitem, e é assim que o dono os quer.
 *
 * O token não acompanha os pixels. É uma chave de acesso à conta de anúncios, por isso não
 * entra no documento do quiz, não é publicado com ele e não volta para o navegador — nem
 * para o do dono. Daqui só saem os últimos quatro caracteres, o suficiente para ele
 * reconhecer qual é.
 */

/** Os canais que têm API de conversões. Os outros medem só pelo navegador. */
export const CAPI_CHANNELS = ["meta", "tiktok"] as const;
export type CapiChannel = (typeof CAPI_CHANNELS)[number];

/** Os últimos quatro caracteres de cada token deste quiz, por `canal:pixel`. */
export type TokenStatus = Record<string, string>;

/** O que a plataforma precisa de saber de quem está a ver, e nada mais do que isso. */
function visitor(): { ip: string; userAgent: string; origin: string } {
  const request = getRequest();
  const header = (name: string) => request?.headers.get(name) ?? "";
  const forwarded = header("x-forwarded-for").split(",")[0]?.trim() ?? "";
  let origin = header("origin");
  if (!origin && request?.url) {
    try {
      origin = new URL(request.url).origin;
    } catch {
      origin = "";
    }
  }
  return { ip: forwarded || header("x-real-ip"), userAgent: header("user-agent"), origin };
}

/**
 * Um funil de mentira com um pixel só, para o teste falar com aquele pixel e mais nenhum.
 *
 * `sendConversion` lê os pixels e os eventos permitidos do funil que lhe damos. Carregar o
 * funil a sério só para isto seria uma consulta a mais para a mesma resposta: o teste é do
 * token, e o `PageView` é permitido em qualquer quiz.
 */
function stubFunnel(channel: string, pixelId: string) {
  return {
    id: "test",
    shop: {},
    steps: [],
    settings: { tracking: { [channel]: [{ id: pixelId }] }, events: [], matchContacts: false },
  };
}

/** Confirma que o quiz é mesmo deste dono antes de lhe tocar nos tokens. */
async function ownsFunnel(funnelId: string, userId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("quiz_funnels")
    .select("id")
    .eq("id", funnelId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

const target = z.object({
  funnelId: z.uuid(),
  channel: z.enum(CAPI_CHANNELS),
  pixelId: z.string().trim().min(1).max(40),
});

export const loadQuizTokens = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ funnelId: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<TokenStatus> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Com a service role: a tabela dos tokens não tem política nenhuma para o dono, e é isso
    // que a mantém fora do navegador dele. O dono vem da sessão, não do pedido.
    const { data: rows, error } = await supabaseAdmin
      .from("quiz_tokens")
      .select("channel,pixel_id,last4")
      .eq("funnel_id", data.funnelId)
      .eq("user_id", context.userId);
    if (error) {
      console.error("loadQuizTokens failed", error.code, error.message);
      return {};
    }
    return Object.fromEntries(
      (rows ?? []).map((row) => [`${row.channel}:${row.pixel_id}`, row.last4]),
    );
  });

export const saveQuizToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    target.extend({ token: z.string().trim().min(20).max(500) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ last4: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { seal } = await import("./core/server/conversions.js");
    const { validTrackingId } = await import("./core/shared/schema.js");
    const { tokenKey } = await import("./quiz-tracking.server");

    if (!validTrackingId(data.channel, data.pixelId)) throw new Error("bad-pixel-id");
    if (!(await ownsFunnel(data.funnelId, context.userId))) throw new Error("not-yours");

    const last4 = data.token.slice(-4);
    const { error } = await supabaseAdmin.from("quiz_tokens").upsert(
      {
        funnel_id: data.funnelId,
        user_id: context.userId,
        channel: data.channel,
        pixel_id: data.pixelId,
        sealed: seal(data.token, tokenKey()),
        last4,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "funnel_id,channel,pixel_id" },
    );
    if (error) {
      // Sem o corpo do pedido no registo: ele leva o token.
      console.error("saveQuizToken failed", error.code, error.message);
      throw new Error("Could not save the token");
    }
    return { last4 };
  });

export const removeQuizToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => target.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("quiz_tokens")
      .delete()
      .eq("funnel_id", data.funnelId)
      .eq("user_id", context.userId)
      .eq("channel", data.channel)
      .eq("pixel_id", data.pixelId);
    if (error) {
      console.error("removeQuizToken failed", error.code, error.message);
      throw new Error("Could not remove the token");
    }
    return { ok: true };
  });

/**
 * O botão de teste: manda um `PageView` com o código de teste da plataforma e diz o que ela
 * respondeu. O código vem da página de testes da Meta ou do TikTok e não é guardado, para
 * não ficar ligado por engano.
 */
export const testQuizToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    target.extend({ testCode: z.string().trim().max(60).catch("") }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; message: string }> => {
    const { sendTest } = await import("./core/server/conversions.js");
    const { readToken } = await import("./quiz-tracking.server");
    if (!(await ownsFunnel(data.funnelId, context.userId)))
      return { ok: false, message: "not-yours" };

    const token = await readToken(data.funnelId, data.channel, data.pixelId);
    if (!token) return { ok: false, message: "no-token" };

    const who = visitor();
    const result = await sendTest({
      funnel: stubFunnel(data.channel, data.pixelId),
      channel: data.channel,
      id: data.pixelId,
      testCode: data.testCode,
      url: who.origin || "https://example.com",
      person: { ip: who.ip, userAgent: who.userAgent, vid: "", fields: {} },
      getToken: async () => token,
    });
    return { ok: Boolean(result.ok), message: String(result.message ?? "") };
  });
