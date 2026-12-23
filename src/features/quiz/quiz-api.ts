import { DEFAULT_LEGAL } from "./quiz";
import {
  createQuizFunnel,
  deleteQuizFunnel,
  listQuizFunnels,
  loadQuizEvents,
  loadQuizStats,
  publishQuizFunnel,
  saveQuizFunnel,
  setQuizLive,
  uploadQuizImage,
} from "./quiz.functions";
import {
  loadQuizTokens,
  removeQuizToken,
  saveQuizToken,
  testQuizToken,
  type CapiChannel,
  type TokenStatus,
} from "./quiz-tracking";
import { VIDEO_DEFAULTS } from "./quiz-video-fields";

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
  events: (id: string) => Promise<unknown[]>;
  contacts: () => Promise<Record<string, unknown>>;
  saveContact: () => Promise<void>;
  removeContact: () => Promise<void>;
  orders: () => Promise<Record<string, unknown>>;
  saveOrder: () => Promise<void>;
  removeOrder: () => Promise<void>;
  uploadImage: (file: File) => Promise<string>;
  /** Põe o quiz no ar ou tira-o, sem publicar outra vez. */
  setLive: (id: string, active: boolean) => Promise<void>;
  /** Os tokens das APIs de conversão deste quiz. O núcleo só desenha o campo com isto. */
  secrets: (funnelId: string) => {
    status: () => Promise<TokenStatus>;
    save: (channel: string, pixelId: string, token: string) => Promise<void>;
    remove: (channel: string, pixelId: string) => Promise<void>;
    test: (
      channel: string,
      pixelId: string,
      testCode: string,
    ) => Promise<{ ok: boolean; message: string }>;
  };
};

/** O que um quiz mostra antes de alguém lá ter passado. */
const NO_STATS = {
  visits: 0,
  leads: 0,
  orders: 0,
  interactionRate: 0,
  completionRate: 0,
  now: 0,
};

/**
 * A frase que explica o código ao cliente, escrita no bloco Resumo de quem vende.
 *
 * Tem de estar à frente dele **antes** de confirmar, e tem de dizer o porquê — um código sem
 * explicação é um número que ninguém guarda, e na porta ninguém o sabe dizer. O campo `note`
 * do Resumo já existe no núcleo; isto só o preenche quando o dono ainda não escreveu nada,
 * para nunca apagar o texto dele.
 */
const CODE_NOTE =
  "Guarde o código que vai receber a seguir: é com ele que confirma a entrega, " +
  "depois de receber a encomenda e de pagar. Serve para ninguém receber o seu produto por si.";

function withCodeNote(funnel: Funnel): Funnel {
  const steps = funnel["steps"];
  if (!Array.isArray(steps)) return funnel;
  return {
    ...funnel,
    steps: steps.map((step) => {
      const blocks = (step as { blocks?: unknown })?.blocks;
      if (!Array.isArray(blocks)) return step;
      return {
        ...(step as object),
        blocks: blocks.map((block) => {
          const b = block as { type?: string; props?: Record<string, unknown> };
          if (b.type !== "summary") return block;
          const note = String(b.props?.["note"] ?? "").trim();
          // Acrescenta, não substitui: o modelo já diz coisas suas e elas continuam a ser
          // verdade. Se já falar de código, fica como está — o dono escreveu-o.
          if (/c[óo]digo/i.test(note)) return block;
          return {
            ...b,
            props: { ...b.props, note: note ? `${note} ${CODE_NOTE}` : CODE_NOTE },
          };
        }),
      };
    }),
  };
}

/**
 * Põe nos blocos de vídeo os campos que o editor passou a ter.
 *
 * `make()` só corre em blocos novos, por isso um vídeo montado antes destes campos
 * existirem não tinha nenhum deles — e no painel os sub-campos ficavam escondidos, porque
 * dependem de um interruptor que ainda não estava lá. O dono via "mostrar quantos estão a
 * ver" desligado enquanto o leitor já os mostrava.
 *
 * Só preenche o que falta: um valor que o dono tenha escrito nunca é tocado.
 */
function withVideoDefaults(funnel: Funnel): Funnel {
  const steps = funnel["steps"];
  if (!Array.isArray(steps)) return funnel;
  return {
    ...funnel,
    steps: steps.map((step) => {
      const blocks = (step as { blocks?: unknown })?.blocks;
      if (!Array.isArray(blocks)) return step;
      return {
        ...(step as object),
        blocks: blocks.map((block) => {
          const b = block as { type?: string; props?: Record<string, unknown> };
          if (b.type !== "video") return block;
          return { ...b, props: { ...VIDEO_DEFAULTS, ...b.props } };
        }),
      };
    }),
  };
}

/**
 * Tira os pixéis que ficaram por preencher.
 *
 * Publicar nunca exigiu um pixel — "sem pixéis" é apenas um aviso. O que bloqueava era
 * outra coisa: carregar em "Adicionar" e deixar o campo vazio deixa lá uma entrada sem
 * identificador, e uma entrada sem identificador conta como pixel mal escrito, que é erro
 * e trava a publicação. O dono via "corrige isto primeiro" por causa de uma caixa vazia
 * que nem sabia que tinha criado.
 *
 * Uma entrada vazia não é um pixel: é uma caixa que ninguém chegou a preencher. Desaparece
 * ao gravar. Um pixel escrito continua a valer, e um escrito mal continua a ser apanhado —
 * esse erro é útil.
 */
function withoutEmptyPixels(funnel: Funnel): Funnel {
  const settings = funnel["settings"] as Record<string, unknown> | undefined;
  const tracking = settings?.["tracking"] as Record<string, { id?: unknown }[]> | undefined;
  if (!tracking) return funnel;
  const clean: Record<string, { id?: unknown }[]> = {};
  for (const [channel, list] of Object.entries(tracking))
    clean[channel] = (list ?? []).filter((pixel) => String(pixel?.id ?? "").trim());
  return { ...funnel, settings: { ...settings, tracking: clean } };
}

export function makeQuizApi(reload: () => void): QuizApi {
  const rows = new Map<string, Funnel>();

  /**
   * O que o servidor sabe dos tokens deste quiz: os últimos quatro caracteres de cada um.
   *
   * Guardado aqui para o painel não ter de voltar a perguntar a cada repintura. Vazio até
   * o construtor abrir um quiz e pedir o estado.
   */
  let tokens: TokenStatus = {};

  return {
    list: async () => {
      // Os números vêm agregados numa consulta só: trazer os acontecimentos todos para
      // contar quatro coisas seria pedir dezenas de milhares de linhas de dez em dez
      // segundos, que é a cadência com que a lista se repinta sozinha.
      const [{ funnels }, { stats }] = await Promise.all([
        listQuizFunnels(),
        loadQuizStats().catch(() => ({ stats: {} as Record<string, typeof NO_STATS> })),
      ]);
      return funnels.map((row) => {
        const funnel = withVideoDefaults({
          ...((row.draft as Funnel | null) ?? {}),
          id: row.id,
          name: row.name,
        } as Funnel);
        rows.set(row.id, funnel);
        return {
          id: row.id,
          // No ar é publicado **e** ligado: um quiz desligado continua gravado, mas a
          // porta está fechada e o cartão tem de o dizer.
          live: Boolean(row.publishedAt) && row.active,
          active: row.active,
          url: row.slug ? `/q/${row.slug}` : `/q/${row.id}`,
          updatedAt: row.updatedAt,
          funnel,
          stats: stats[row.id] ?? NO_STATS,
        };
      });
    },

    create: async (funnel) => {
      // O documento vem já montado pelo modelo que o dono escolheu na galeria. O rodapé
      // legal entra por cima: um quiz pergunta sobre saúde, dinheiro ou crenças, e quem
      // responde tem o direito de saber o que lhes acontece antes de as dar.
      const withLegal = withCodeNote({ ...funnel, legal: funnel.legal ?? DEFAULT_LEGAL });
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
      const clean = withoutEmptyPixels(funnel);
      await saveQuizFunnel({
        data: {
          id,
          name: String(funnel.name ?? ""),
          slug: String(funnel.slug ?? ""),
          draft: clean as never,
          legal: funnel.legal ?? DEFAULT_LEGAL,
        },
      });
      rows.set(id, clean);
      reload();
      return { revision: 1 };
    },

    publish: async (funnel) => {
      const { url } = await publishQuizFunnel({
        data: { id: String(funnel.id ?? ""), draft: withoutEmptyPixels(funnel) as never },
      });
      reload();
      return { url };
    },

    /**
     * O interruptor do cartão. Pôr no ar é publicar.
     *
     * Eram duas coisas separadas e não deviam ser: um quiz por publicar ficava com um
     * botão que o ligava sem nada para servir, e o dono carregava nele sem perceber
     * porque continuava fora do ar. Agora pôr no ar publica o rascunho tal como está e
     * abre a porta, de uma vez. Tirar do ar fecha a porta e não toca na cópia publicada,
     * para voltar a pôr no ar não mudar o que quem tem o link já viu.
     */
    setLive: async (id, active) => {
      if (active) {
        const funnel = rows.get(id);
        if (funnel)
          await publishQuizFunnel({
            data: { id, draft: withoutEmptyPixels(funnel) as never },
          });
      }
      await setQuizLive({ data: { id, active } });
      reload();
    },

    /**
     * Os acontecimentos do quiz, que é de onde o núcleo tira tudo o resto.
     *
     * Resultados, Contactos e Encomendas são todos calculados a partir desta lista. Durante
     * um tempo isto devolvia uma lista vazia: a recolha funcionava, os acontecimentos
     * entravam na base, e as três vistas mostravam zeros — como se ninguém tivesse passado.
     */
    events: async (id) => (await loadQuizEvents({ data: { id: String(id) } })).events,

    // Os contactos e as encomendas que o dono anota à mão (estado, nota, removido) ainda não
    // têm onde ser guardados. O que o visitante fez vem todo dos acontecimentos acima.
    contacts: async () => ({}),
    saveContact: async () => {},
    removeContact: async () => {},
    orders: async () => ({}),
    saveOrder: async () => {},
    removeOrder: async () => {},

    /**
     * Os tokens das APIs de conversão da Meta e do TikTok, deste quiz.
     *
     * Um por pixel, como as plataformas os emitem, e tantos quantos este quiz precisar.
     * Ficam cifrados no servidor e nunca voltam para cá: daqui só se vê os últimos quatro
     * caracteres, que chegam para o dono reconhecer qual é.
     */
    secrets: (funnelId) => ({
      status: async () => {
        tokens = await loadQuizTokens({ data: { funnelId } });
        return tokens;
      },
      save: async (channel, pixelId, token) => {
        const { last4 } = await saveQuizToken({
          data: { funnelId, channel: channel as CapiChannel, pixelId, token },
        });
        tokens = { ...tokens, [`${channel}:${pixelId}`]: last4 };
      },
      remove: async (channel, pixelId) => {
        await removeQuizToken({
          data: { funnelId, channel: channel as CapiChannel, pixelId },
        });
        const next = { ...tokens };
        delete next[`${channel}:${pixelId}`];
        tokens = next;
      },
      test: async (channel, pixelId, testCode) =>
        testQuizToken({
          data: { funnelId, channel: channel as CapiChannel, pixelId, testCode },
        }),
    }),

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
