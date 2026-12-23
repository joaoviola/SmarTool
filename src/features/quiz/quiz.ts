import { z } from "zod";

/**
 * Funis de quiz: um quiz que faz perguntas, pontua as respostas e leva cada pessoa ao sítio
 * que o dono escolheu para ela.
 *
 * O motor, o construtor e os modelos vivem em `core/`, copiados da skill sem uma linha
 * alterada, para uma actualização futura poder substituir a pasta inteira. Este ficheiro é a
 * ponte: o que esta aplicação guarda, valida e mostra à volta deles.
 */

export const MAX_QUIZ_NAME = 120;

/**
 * Todo o quiz publicado leva isto ao fundo. Não é decoração legal: um quiz pergunta sobre
 * saúde, dinheiro ou crenças, e quem responde tem o direito de saber o que acontece às
 * respostas antes de as dar.
 */
export const quizLegalSchema = z.object({
  /** A linha de direitos de autor. `{ano}` é trocado pelo relógio de quem visita. */
  copyright: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 300)),
  /** O resumo da política de privacidade, em texto. */
  privacy: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 4000)),
  /** Um endereço para a política completa, quando existe. Vazio esconde a ligação. */
  privacyUrl: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 2048)),
});

export type QuizLegal = z.infer<typeof quizLegalSchema>;

/** O que uma loja em Angola precisa de dizer, pronto a editar. */
export const DEFAULT_LEGAL: QuizLegal = {
  copyright: "{marca} · Todos os direitos reservados · © {ano}",
  privacy:
    "As respostas que der aqui servem apenas para lhe mostrarmos o resultado e, se nos " +
    "deixar o contacto, para falarmos consigo sobre esta oferta. Não vendemos nem " +
    "partilhamos as suas respostas com terceiros. As ferramentas de medição recebem apenas " +
    "o facto de ter avançado, nunca o que respondeu. Pode pedir-nos a qualquer momento o " +
    "acesso aos seus dados ou a sua eliminação pelo contacto indicado nesta página.",
  privacyUrl: "",
};

export const quizSchema = z.object({
  name: z
    .string()
    .trim()
    .catch("")
    .transform((v) => v.slice(0, MAX_QUIZ_NAME)),
  legal: quizLegalSchema,
});

export type QuizFunnel = {
  id: string;
  name: string;
  slug: string;
  /** O documento do construtor, validado pelo núcleo e não por nós. */
  draft: import("@/integrations/supabase/types").Json;
  published: import("@/integrations/supabase/types").Json | null;
  publishedAt: string | null;
  revision: number;
  updatedAt: string;
  /** Falso tira o quiz do ar sem perder o que está publicado. */
  active: boolean;
};

/** Os quatro números que o cartão de cada quiz mostra, dos últimos sete dias. */
export type QuizStats = {
  visits: number;
  leads: number;
  orders: number;
  interactionRate: number;
  completionRate: number;
  /** Quantos estão no quiz neste minuto. */
  now: number;
};

/** O mesmo tratamento que o endereço da VSL leva, pelas mesmas razões. */
export function cleanSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Troca as marcas do rodapé pelo que é verdade no momento em que a página abre. */
export function fillLegal(text: string, brand: string): string {
  return text.replace(/\{ano\}/g, String(new Date().getFullYear())).replace(/\{marca\}/g, brand);
}
