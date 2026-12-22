import { DEFAULT_LEGAL } from "./quiz";
import {
  createQuizFunnel,
  deleteQuizFunnel,
  listQuizFunnels,
  publishQuizFunnel,
  saveQuizFunnel,
  listVslVideos,
  uploadQuizImage,
} from "./quiz.functions";

/**
 * O que o núcleo pede à aplicação para a aba funcionar, num sítio só.
 *
 * Cada nome e cada forma vêm do contrato escrito no topo de `core/client/app.js`. Mudar um
 * deles aqui parte a aba em silêncio, por isso ficam juntos e comentados.
 */

type Funnel = Record<string, unknown> & {
  id?: string;
  name?: string;
  slug?: string;
  legal?: typeof DEFAULT_LEGAL;
};

export type QuizApi = {
  list: () => Promise<unknown[]>;
  create: (funnel: Funnel) => Promise<unknown>;
  load: (id: string) => Promise<unknown>;
  remove: (id: string) => Promise<void>;
  save: (funnel: Funnel) => Promise<{ revision: number }>;
  publish: (funnel: Funnel) => Promise<{ url: string }>;
  events: () => Promise<unknown[]>;
  contacts: () => Promise<Record<string, unknown>>;
  saveContact: () => Promise<void>;
  removeContact: () => Promise<void>;
  orders: () => Promise<Record<string, unknown>>;
  saveOrder: () => Promise<void>;
  removeOrder: () => Promise<void>;
  uploadImage: (file: File) => Promise<string>;
  listVideos: () => Promise<unknown[]>;
};

/** Os números que a lista mostra em cada cartão. Zero enquanto não houver recolha. */
const NO_STATS = {
  visits: 0,
  leads: 0,
  orders: 0,
  interactionRate: 0,
  completionRate: 0,
  now: 0,
};

export function makeQuizApi(reload: () => void): QuizApi {
  const rows = new Map<string, Funnel>();

  return {
    list: async () => {
      const { funnels } = await listQuizFunnels();
      return funnels.map((row) => {
        const funnel = {
          ...((row.draft as Funnel | null) ?? {}),
          id: row.id,
          name: row.name,
        } as Funnel;
        rows.set(row.id, funnel);
        return {
          id: row.id,
          live: Boolean(row.publishedAt),
          url: row.slug ? `/q/${row.slug}` : `/q/${row.id}`,
          updatedAt: row.updatedAt,
          funnel,
          stats: NO_STATS,
        };
      });
    },

    create: async (funnel) => {
      // O documento vem já montado pelo modelo que o dono escolheu na galeria. O rodapé
      // legal entra por cima: um quiz pergunta sobre saúde, dinheiro ou crenças, e quem
      // responde tem o direito de saber o que lhes acontece antes de as dar.
      const withLegal = { ...funnel, legal: funnel.legal ?? DEFAULT_LEGAL };
      const { id } = await createQuizFunnel({
        data: { name: String(funnel.name ?? "Quiz"), draft: withLegal as never },
      });
      const saved = { ...withLegal, id } as Funnel;
      rows.set(id, saved);
      reload();
      return saved;
    },

    load: async (id) => rows.get(id) ?? null,

    remove: async (id) => {
      await deleteQuizFunnel({ data: { id } });
      rows.delete(id);
      reload();
    },

    save: async (funnel) => {
      const id = String(funnel.id ?? "");
      await saveQuizFunnel({
        data: {
          id,
          name: String(funnel.name ?? ""),
          slug: String(funnel.slug ?? ""),
          draft: funnel as never,
          legal: funnel.legal ?? DEFAULT_LEGAL,
        },
      });
      rows.set(id, funnel);
      reload();
      return { revision: 1 };
    },

    publish: async (funnel) => {
      const { url } = await publishQuizFunnel({
        data: { id: String(funnel.id ?? ""), draft: funnel as never },
      });
      reload();
      return { url };
    },

    // Ainda sem recolha: devolvem vazio em vez de mentir com números inventados.
    events: async () => [],
    contacts: async () => ({}),
    saveContact: async () => {},
    removeContact: async () => {},
    orders: async () => ({}),
    saveOrder: async () => {},
    removeOrder: async () => {},

    // Os leitores de VSL do dono, para escolher um dentro do quiz sem ir à outra aba.
    listVideos: async () => (await listVslVideos()).videos,

    // As imagens vão para o armazenamento, senão desapareciam ao fechar o separador e o
    // quiz publicado ficava com buracos onde havia fotografias.
    uploadImage: async (file: File) => {
      const { url } = await uploadQuizImage({
        data: {
          name: file.name,
          type: file.type,
          bytes: Array.from(new Uint8Array(await file.arrayBuffer())),
        },
      });
      return url;
    },
  };
}
