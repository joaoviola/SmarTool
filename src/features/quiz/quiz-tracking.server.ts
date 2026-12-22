import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * O que toca nos tokens em claro. Só servidor, e por isso num ficheiro à parte.
 *
 * `quiz-tracking.ts` é importado pelo navegador — é de lá que o painel chama as funções de
 * servidor. Deixar isto lá dentro punha um caminho para a chave de cifra e para a service
 * role dentro de um ficheiro que o cliente carrega. Não corria, mas estava lá, e o próprio
 * construtor avisava. Aqui não chega lá nunca.
 */

/**
 * A chave que cifra os tokens, 32 bytes em base64 (`openssl rand -base64 32`).
 *
 * Vive no ambiente do servidor e não na base de dados, de propósito: quem leia a tabela sem
 * ela não leva nada que possa usar. Perdê-la significa voltar a colar os tokens.
 */
export function tokenKey(): string {
  const key = process.env["QUIZ_TOKEN_KEY"] ?? "";
  if (Buffer.from(key, "base64").length !== 32) throw new Error("quiz-token-key-missing");
  return key;
}

/**
 * O token decifrado, para o servidor o usar e deitar fora. Nunca volta para um navegador.
 *
 * Identificado pelo quiz e não pelo dono: quem precisa dele é a recolha pública, que corre
 * sem sessão nenhuma.
 */
export async function readToken(
  funnelId: string,
  channel: string,
  pixelId: string,
): Promise<string | null> {
  const { open } = await import("./core/server/conversions.js");
  const { data } = await supabaseAdmin
    .from("quiz_tokens")
    .select("sealed")
    .eq("funnel_id", funnelId)
    .eq("channel", channel)
    .eq("pixel_id", pixelId)
    .maybeSingle();
  if (!data?.sealed) return null;
  try {
    return open(data.sealed, tokenKey());
  } catch {
    // Chave trocada ou registo estragado: melhor não enviar nada do que enviar lixo.
    console.error("readToken could not open the token", channel, pixelId);
    return null;
  }
}
