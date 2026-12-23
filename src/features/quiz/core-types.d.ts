/**
 * Declarações para o núcleo do quiz, que é JavaScript simples e vem da skill sem tipos.
 *
 * Escritas à mão e mantidas aqui, fora de `core/`, para uma actualização da skill poder
 * substituir essa pasta inteira sem levar estas com ela.
 */
declare module "*/core/client/builder.js" {
  export function mountBuilder(
    host: HTMLElement,
    options: Record<string, unknown>,
  ): { destroy: () => void; getFunnel: () => unknown; refresh?: () => void };
}

declare module "*/core/shared/schema.js" {
  export function newFunnel(t: unknown, name: string): Record<string, unknown>;
  export const CATALOG: Record<string, unknown>;
  export function preflight(funnel: unknown, t?: unknown): unknown;
  /** Põe um quiz gravado por uma versão anterior em dia. Seguro de correr vezes sem conta. */
  export function migrate<T>(funnel: T): T;
  /** Os canais de pixel que o núcleo conhece, pela ordem em que os mostra. */
  export const CHANNELS: string[];
  /** Diz se um identificador tem a forma que aquele canal emite. */
  export function validTrackingId(channel: string, id: unknown): boolean;
}

declare module "*/core/shared/templates.js" {
  /**
   * Ponto de extensão acrescentado ao núcleo: regista um ponto de partida próprio.
   *
   * `build` recebe os mesmos ajudantes que os de origem usam — `S` para uma etapa, `Q` para
   * uma pergunta, `done` para fechar — e devolve o quiz montado.
   */
  export function registerTemplate(
    meta: {
      id: string;
      cat: string;
      name: [string, string];
      about: [string, string];
      why: [string, string];
    },
    build: (kit: never) => unknown,
  ): void;
  export const TEMPLATES: string[];
  export function fromTemplate(id: string, t: unknown): Record<string, unknown>;
  export function templateName(id: string, lang: string): string;
}

declare module "*/core/shared/shop-templates.js" {
  export const SHOP_TEMPLATES: string[];
  export function shopTemplate(id: string, k: unknown): Record<string, unknown>;
}

declare module "*/core/shared/i18n.js" {
  export function translator(preferred: string, extra?: Record<string, unknown>): unknown;
  /**
   * Os dicionários completos, por idioma. O núcleo troca o dicionário inteiro pelo que lhe
   * dermos, por isso quem quiser mudar uma frase tem de lhe devolver este com ela por cima.
   */
  export const DICTIONARIES: Record<string, Record<string, string>>;
}

declare module "*/core/client/app.js" {
  export function mountQuizApp(
    host: HTMLElement,
    options: Record<string, unknown>,
  ): { destroy: () => void; setTheme: (theme: string) => void; home: () => void };
}

declare module "*/core/shared/publish.js" {
  export function buildPage(
    funnel: unknown,
    options: {
      runtimeUrl: string;
      collectUrl: string;
      couponUrl?: string;
      ownHosts?: string[];
      pageUrl?: string;
    },
  ): string;
  export function publicFunnel(funnel: unknown): unknown;
  export function embedCode(url: string, title?: string): string;
}

declare module "*/core/server/collect.js" {
  export function cleanEvent(funnel: unknown, event: unknown, now?: number): unknown;
}

declare module "*/core/server/conversions.js" {
  /** Cifra e decifra um token com AES-256-GCM. A chave são 32 bytes em base64. */
  export function seal(text: string, key: string): string;
  export function open(box: string, key: string): string;
  /** Um evento de teste num pixel só, com o código que a plataforma dá na sua página de testes. */
  export function sendTest(options: Record<string, unknown>): Promise<{
    ok: boolean;
    message?: string;
  }>;
  export function sendConversion(
    options: Record<string, unknown>,
  ): Promise<{ channel: string; id: string; ok: boolean; message?: string }[]>;
}

declare module "*/core/site/runtime.js" {
  /**
   * O fabricante de elementos do núcleo: `h(tag, atributos, ...filhos)`.
   *
   * `html` escreve HTML em bruto, `style` aceita um objecto, e um nome que comece por `on`
   * é tratado como ouvinte. O leitor de vídeo da aplicação desenha com ele, para o que sai
   * ser igual ao resto do quiz.
   */
  export function h(
    tag: string,
    attrs?: Record<string, unknown> | null,
    ...children: unknown[]
  ): HTMLElement;
  /** `sid` é uma visita, `vid` é um navegador. As APIs de conversão precisam dos dois. */
  export function mountQuiz(
    host: HTMLElement,
    funnel: unknown,
    options: Record<string, unknown>,
  ): { destroy?: () => void; sid: string; vid: string };
}

declare module "*/core/shared/art.js" {
  /**
   * O ponto de extensão acrescentado ao núcleo: regista desenhos próprios como um grupo
   * novo da biblioteca. Usado para as bandeiras de todos os países.
   */
  export function registerArt(
    group: string,
    drawings: Record<string, () => string>,
    names?: Record<string, Record<string, string>>,
  ): void;
  export function artSvg(ref: string): string;
  export const ART_GROUPS: Record<string, string[]>;
}

declare module "*/core/shared/social.js" {
  /**
   * As redes que o quiz conhece. É um objecto de módulo e os desenhos são lidos no momento
   * em que cada ícone é pintado, por isso a aplicação pode trocá-los antes de montar.
   */
  export const NETWORKS: Record<
    string,
    { name: string; color: string; sign: string; url: (handle: string) => string }
  >;
  export function networkSign(id: string, size?: number): string;
  export function socialUrl(network: string, value: string): string;
}

declare module "*/core/site/pixels.js" {
  /**
   * Carrega os pixels do dono depois da autorização dos cookies e dispara os eventos.
   *
   * `server(nome, idDoEvento)` é chamado para os canais que têm API de conversões, com o
   * mesmo identificador que foi para o navegador — é assim que a plataforma conta uma vez.
   */
  export function createPixels(
    funnel: unknown,
    options: { storage?: unknown; server?: (name: string, eventId: string) => void },
  ): {
    ask: boolean;
    accept: () => void;
    refuse: () => void;
    track: (name: string, data?: Record<string, unknown>, id?: string) => void;
  };
}
