import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * O lado público: a página do quiz e a recolha do que lá acontece.
 *
 * Corre com a service role porque o visitante não tem sessão nenhuma. É por isso que cada
 * consulta aqui filtra sempre por `published_at not null`: um rascunho não existe para o
 * público, e a chave que ignora as políticas não pode ser a porta por onde ele sai.
 */

type Row = { id: string; slug: string | null; published: unknown };

/** O quiz publicado, pelo endereço escolhido ou pelo identificador. */
export async function findPublished(handle: string): Promise<Row | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(handle);
  const query = supabaseAdmin
    .from("quiz_funnels")
    .select("id,slug,published")
    .not("published_at", "is", null);
  const { data } = await (
    isUuid ? query.eq("id", handle) : query.ilike("slug", handle)
  ).maybeSingle();
  return (data as Row | null) ?? null;
}

/** O HTML da página, montado pelo núcleo. */
export async function renderQuizPage(row: Row, origin: string): Promise<string> {
  const { buildPage } = await import("./core/shared/publish.js");
  return buildPage(row.published, {
    runtimeUrl: "/quiz-runtime.js",
    collectUrl: `${origin}/api/quiz/${row.slug || row.id}/events`,
    couponUrl: `${origin}/api/quiz/${row.slug || row.id}/coupon`,
    ownHosts: [new URL(origin).host],
    pageUrl: `${origin}/q/${row.slug || row.id}`,
  });
}

/**
 * Guarda os acontecimentos que o quiz envia.
 *
 * O núcleo limpa e deduplica; o que fica é escrever. `on conflict do nothing` faz com que um
 * lote enviado duas vezes — rede má, separador recarregado — conte uma só vez.
 */
export async function collectEvents(row: Row, body: string): Promise<number> {
  const { cleanEvent } = await import("./core/server/collect.js");
  let list: unknown;
  try {
    list = (JSON.parse(body) as { events?: unknown }).events;
  } catch {
    return 0;
  }
  if (!Array.isArray(list) || list.length > 50) return 0;

  const rows = list
    .map((event) => cleanEvent(row.published, event))
    .filter(Boolean)
    .map((event) => {
      const e = event as Record<string, string | undefined>;
      return {
        funnel_id: row.id,
        id: String(e["id"] ?? ""),
        sid: String(e["sid"] ?? ""),
        vid: String(e["vid"] ?? ""),
        type: String(e["type"] ?? ""),
        step_id: e["stepId"] ?? null,
        block_id: e["blockId"] ?? null,
        data: (event as { data?: unknown }).data ?? {},
        at: new Date(Number((event as { at?: unknown }).at) || Date.now()).toISOString(),
      };
    })
    .filter((e) => e.id && e.type);

  if (rows.length === 0) return 0;
  const { error } = await supabaseAdmin
    .from("quiz_events")
    .insert(rows as never)
    .select("id");
  // 23505 é a chave primária a fazer o seu trabalho: este lote já cá estava.
  if (error && error.code !== "23505") {
    console.error("collectEvents failed", error);
    return 0;
  }
  return rows.length;
}
