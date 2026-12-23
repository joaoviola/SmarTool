/**
 * Os campos do bloco de vídeo, no editor.
 *
 * O leitor da aplicação trouxe coisas que o núcleo não conhece — o recorte que esconde a
 * marca da plataforma, o cartão de arranque, o simulador de presença — e durante um tempo
 * nenhuma delas tinha onde ser mexida. Estava tudo escrito em código e nada no painel: o
 * dono via o resultado e não tinha como o mudar.
 *
 * Isto resolve-o sem tocar no núcleo. `CATALOG` é um objecto de módulo e o editor lê a
 * lista de campos de cada bloco no momento em que desenha o painel, por isso acrescentar
 * aqui chega. Os tipos de campo — interruptor, lista, número, cor, texto — já existem lá
 * todos; o que faltava era alguém declará-los.
 *
 * Nada muda de aspecto em quizzes já montados: cada campo tem por omissão o valor que o
 * leitor já usava, e o leitor lê-os com `??`, por isso um bloco gravado antes disto
 * continua a desenhar-se exactamente como se desenhava.
 */

/** As formas que o vídeo pode tomar, da mais larga à mais alta. */
export const RATIOS = ["16:9", "4:3", "1:1", "4:5", "9:16"] as const;

/** O que cada forma vale como número, para o leitor. */
export const RATIO_VALUE: Record<string, number> = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "4:5": 4 / 5,
  "9:16": 9 / 16,
};

type Field = { key: string; kind: string; values?: readonly string[]; if?: unknown };

/** O que um bloco de vídeo passa a guardar, e com que valores de partida. */
export const VIDEO_DEFAULTS = {
  /** A forma. Vazio segue o interruptor "vídeo vertical" que o núcleo já tinha. */
  ratio: "",
  /** Caber no ecrã sem obrigar a rolar para chegar aos controlos. */
  fitScreen: true,
  /**
   * Altura máxima em pixéis. 0 deixa o leitor decidir.
   *
   * `svh` mede o ecrã do visitante, e dentro do telemóvel desenhado do construtor isso dá
   * um número que não tem nada que ver com a caixa onde o vídeo está. Um número em pixéis
   * vale o mesmo nos dois sítios, que é o que o dono precisa para desenhar à vista.
   */
  maxHeight: 0,
  /** Espaço entre a linha de quem está a ver e o vídeo, em pixéis. */
  presenceGap: 14,
  /** O tamanho da letra dessa linha, em pixéis. */
  presenceSize: 13,
  /** A cor da faixa dos controlos. Vazio usa preto translúcido. */
  barColour: "",
  border: false,
  borderColour: "",
  borderWidth: 3,
  /** A cor do cartão de arranque. Vazio usa a cor do quiz. */
  cardColour: "",
  /** Quanto do cartão deixa ver o vídeo por baixo, de 10 a 100. */
  cardOpacity: 92,
  noticeText: "",
  listenText: "",
  /** O que se lê quando o vídeo acaba. É aqui que o fim de fluxo ganha urgência. */
  endText: "",
  presence: true,
  presenceFrom: 120,
  presenceTo: 480,
  /** O realce do número e da cidade. Vazio usa a cor do quiz. */
  presenceColour: "",
} as const;

const FIELDS: Field[] = [
  { key: "ratio", kind: "select", values: ["", ...RATIOS] },
  { key: "fitScreen", kind: "toggle" },
  { key: "maxHeight", kind: "number" },
  { key: "barColour", kind: "color" },
  { key: "border", kind: "toggle" },
  { key: "borderColour", kind: "color", if: "border" },
  { key: "borderWidth", kind: "number", if: "border" },
  { key: "cardColour", kind: "color" },
  { key: "cardOpacity", kind: "number" },
  { key: "noticeText", kind: "text" },
  { key: "listenText", kind: "text" },
  { key: "endText", kind: "text" },
  { key: "presence", kind: "toggle" },
  { key: "presenceFrom", kind: "number", if: "presence" },
  { key: "presenceTo", kind: "number", if: "presence" },
  { key: "presenceColour", kind: "color", if: "presence" },
  { key: "presenceSize", kind: "number", if: "presence" },
  { key: "presenceGap", kind: "number", if: "presence" },
];

type Catalog = Record<
  string,
  { fields?: Field[]; make?: (t: unknown) => Record<string, unknown> } | undefined
>;

let done = false;

/**
 * Põe os campos no painel e os valores de partida nos blocos novos.
 *
 * Corre uma vez, antes de o construtor desenhar seja o que for. Idempotente: a aba e a
 * página publicada podem viver no mesmo separador e as duas chamam isto.
 */
export function registerVideoFields(catalog: Catalog): void {
  if (done) return;
  done = true;
  const video = catalog["video"];
  if (!video?.fields) return;

  // A seguir ao `poster`, que é o último do núcleo: os campos novos ficam juntos, em baixo,
  // e quem já conhecia o painel não tem de voltar a procurar os antigos.
  const known = new Set(video.fields.map((f) => f.key));
  for (const field of FIELDS) if (!known.has(field.key)) video.fields.push(field);

  const make = video.make;
  if (make)
    video.make = (t: unknown) => ({ ...VIDEO_DEFAULTS, ...make(t) }) as Record<string, unknown>;
}

/**
 * Os nomes dos campos, que o núcleo não tem no dicionário.
 *
 * `f.<chave>` é o rótulo e `o.<valor>` é cada opção de uma lista — é assim que o editor os
 * pede ao tradutor.
 */
export const VIDEO_WORDS = {
  pt: {
    "f.ratio": "Forma do vídeo",
    "f.fitScreen": "Caber no ecrã, sem rolar",
    "f.maxHeight": "Altura máxima, em pixéis (0 = livre)",
    "f.barColour": "Cor da faixa dos controlos",
    "f.border": "Contorno à volta do vídeo",
    "f.borderColour": "Cor do contorno",
    "f.borderWidth": "Espessura do contorno",
    "f.cardColour": "Cor do cartão de arranque",
    "f.cardOpacity": "Opacidade do cartão, de 10 a 100",
    "f.noticeText": "Primeira linha do cartão",
    "f.listenText": "Segunda linha do cartão",
    "f.endText": "O que dizer quando o vídeo acaba",
    "f.presence": "Mostrar quantos estão a ver",
    "f.presenceFrom": "Nunca menos de",
    "f.presenceTo": "Nunca mais de",
    "f.presenceColour": "Cor do número e da cidade",
    "f.presenceSize": "Tamanho da letra, em pixéis",
    "f.presenceGap": "Espaço até ao vídeo, em pixéis",
    "o.16:9": "16:9 — deitado",
    "o.4:3": "4:3 — quase quadrado",
    "o.1:1": "1:1 — quadrado",
    "o.4:5": "4:5 — em pé",
    "o.9:16": "9:16 — telemóvel",
  },
  en: {
    "f.ratio": "Video shape",
    "f.fitScreen": "Fit the screen, no scrolling",
    "f.maxHeight": "Maximum height, in pixels (0 = free)",
    "f.barColour": "Controls bar colour",
    "f.border": "Border around the video",
    "f.borderColour": "Border colour",
    "f.borderWidth": "Border width",
    "f.cardColour": "Start card colour",
    "f.cardOpacity": "Card opacity, 10 to 100",
    "f.noticeText": "First line of the card",
    "f.listenText": "Second line of the card",
    "f.endText": "What to say when the video ends",
    "f.presence": "Show how many are watching",
    "f.presenceFrom": "Never fewer than",
    "f.presenceTo": "Never more than",
    "f.presenceColour": "Colour of the number and the city",
    "f.presenceSize": "Text size, in pixels",
    "f.presenceGap": "Space down to the video, in pixels",
    "o.16:9": "16:9 — landscape",
    "o.4:3": "4:3 — almost square",
    "o.1:1": "1:1 — square",
    "o.4:5": "4:5 — upright",
    "o.9:16": "9:16 — phone",
  },
} as const;
